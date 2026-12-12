"""Scénarios de réservation / paiement via l'API (serveur lancé sur :3100)."""
import hmac, hashlib, json, time, base64, datetime, subprocess, sys, threading
import urllib.request, urllib.error

BASE = "http://localhost:3100"
SECRET = [l.split("=",1)[1].strip() for l in open("/tmp/test.env") if l.startswith("APP_SECRET=")][0]
WHSEC = "whsec_offline_test_secret"
results = []
KEEP_LIMITS = False
def ok(name, cond, extra=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f" — {extra}" if extra else ""))

def sql(q):
    out = subprocess.run(["psql", "-h", "/tmp", "-U", "postgres", "newgeorges", "-tAc", q], capture_output=True, text=True)
    if out.returncode: raise RuntimeError(out.stderr)
    return out.stdout.strip()

def b36(n):
    a = "0123456789abcdefghijklmnopqrstuvwxyz"; s = ""
    while n: n, r = divmod(n, 36); s = a[r] + s
    return s
def form_token(scope):
    ts = b36(int(time.time() * 1000) - 10_000)
    sig = base64.urlsafe_b64encode(hmac.new(SECRET.encode(), f"{scope}.{ts}".encode(), hashlib.sha256).digest()).decode().rstrip("=")[:32]
    return f"{ts}.{sig}"

def call(method, path, body=None, headers=None, origin=True):
    if path.startswith("/api/reservations") and not KEEP_LIMITS: sql("delete from rate_limits")
    h = {"Content-Type": "application/json", **(headers or {})}
    if origin: h["Origin"] = BASE
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    req = urllib.request.Request(BASE + path, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req) as r: return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        raw = e.read()
        try: return e.code, json.loads(raw)
        except Exception: return e.code, raw.decode()[:200]

def webhook(event):
    payload = json.dumps(event).encode()
    t = int(time.time())
    sig = hmac.new(WHSEC.encode(), f"{t}.".encode() + payload, hashlib.sha256).hexdigest()
    return call("POST", "/api/stripe/webhook", payload, {"Stripe-Signature": f"t={t},v1={sig}"}, origin=False)

def set_setting(key, value): sql(f"insert into settings(key,value) values('{key}', '{json.dumps(value)}'::jsonb) on conflict(key) do update set value=excluded.value")

def next_dow(dow, min_days=3):
    d = datetime.date.today() + datetime.timedelta(days=min_days)
    while d.isoweekday() % 7 != dow: d += datetime.timedelta(days=1)
    return d.isoformat()

def person(i, **kw):
    return {"firstName": "Test", "lastName": f"Client{i}", "email": f"client{i}@example.com", "phone": "06 12 34 56 78",
            "termsAccepted": True, "token": form_token("reservation"), "website": "", **kw}

# --- Préparation
sql("delete from refunds; delete from payments; delete from reservation_history; delete from email_log; delete from reservations; delete from customers; delete from events; delete from date_overrides; delete from rate_limits; delete from stripe_events;")
FRI = next_dow(5)
SAT = next_dow(6)
set_setting("booking", {"enabled": True, "holdMinutes": 30, "minNoticeMinutes": 60, "maxDaysAhead": 90, "capacityMode": "SERVICE", "averageDurationMinutes": 120, "totalCapacity": 100, "autoConfirmAfterPayment": True, "autoConfirmWithoutDeposit": False, "maxPartySizeOnline": 20, "minPartySize": 1, "cancellationDeadlineHours": 48, "autoRefundOnTimelyCancellation": True})
set_setting("deposit", {"mode": "NONE", "amountCents": 1000})

# 1. Disponibilités
st, d = call("GET", f"/api/availability?date={FRI}&party=4")
ok("Disponibilités d'un vendredi (2 services)", st == 200 and d["open"] and len(d["services"]) == 2, f"{[s['name'] for s in d['services']]}")
mon = next_dow(1)
st, d = call("GET", f"/api/availability?date={mon}&party=2")
ok("Lundi fermé (aucun service)", st == 200 and not d["open"], d.get("closedReason"))

# 2. Sécurité API
st, _ = call("POST", "/api/reservations", {**person(0), "date": FRI, "time": "20:00", "partySize": 2}, origin=False)
ok("Refus sans en-tête Origin (CSRF)", st == 403)
st, _ = call("POST", "/api/reservations", {**person(0), "date": FRI, "time": "20:00", "partySize": 2, "token": "faux.jeton"})
ok("Refus d'un jeton de formulaire falsifié", st == 400)
st, _ = call("POST", "/api/reservations", {**person(0), "date": FRI, "time": "20:00", "partySize": 2, "website": "spam"})
ok("Pot de miel anti-robot", st == 400)
st, _ = webhook({"id": "evt_x", "type": "checkout.session.completed"}) if False else (None, None)
p = json.dumps({"id": "evt_bad"}).encode()
st, _ = call("POST", "/api/stripe/webhook", p, {"Stripe-Signature": "t=1,v1=deadbeef"}, origin=False)
ok("Webhook Stripe : signature invalide refusée", st == 400)

# 3. Réservation classique sans acompte
st, d = call("POST", "/api/reservations", {**person(1), "date": FRI, "time": "20:00", "partySize": 4, "comment": "Anniversaire"})
ok("Réservation classique sans acompte", st == 200 and "/reservation/gerer/" in d["redirect"], d.get("reference"))
token1 = d["redirect"].split("/gerer/")[1].split("?")[0]
r1 = sql(f"select status, service_name from reservations where reference='{d['reference']}'")
ok("Statut « en attente de confirmation » + service affecté", r1 == "PENDING_CONFIRMATION|Soir", r1)

# 4. Annulation client par lien sécurisé
st, d = call("POST", "/api/reservations/cancel", {"token": token1})
ok("Annulation par le client via lien sécurisé", st == 200 and d["ok"])
st, d = call("POST", "/api/reservations/cancel", {"token": token1})
ok("Double annulation refusée", st == 400)
st, d = call("POST", "/api/reservations/cancel", {"token": "inconnu"})
ok("Lien invalide refusé", st == 400)

# 5. Capacité et réservations simultanées
sql(f"insert into date_overrides(date, service_name, closed, capacity) values('{SAT}', 'Soir', false, 6)")
st, d = call("GET", f"/api/availability?date={SAT}&party=4")
soir = [s for s in d["services"] if s["name"] == "Soir"][0]
ok("Capacité spéciale appliquée (6 places)", all(x["remaining"] == 6 for x in soir["slots"]), str(soir["slots"][:1]))
res = []
def book(i):
    res.append(call("POST", "/api/reservations", {**person(10 + i), "date": SAT, "time": "20:00", "partySize": 4}))
ths = [threading.Thread(target=book, args=(i,)) for i in range(4)]
[t.start() for t in ths]; [t.join() for t in ths]
codes = sorted(s for s, _ in res)
ok("4 demandes simultanées pour 6 places : une seule acceptée", codes.count(200) == 1 and codes.count(409) == 3, str(codes))
total = sql(f"select coalesce(sum(party_size),0) from reservations where date='{SAT}' and status in ('PENDING_CONFIRMATION','CONFIRMED','PENDING_PAYMENT')")
ok("Capacité jamais dépassée", int(total) <= 6, f"{total} couverts")
st, d = call("POST", "/api/reservations", {**person(20), "date": SAT, "time": "20:00", "partySize": 2})
ok("Réservation des 2 dernières places", st == 200)
st, d = call("POST", "/api/reservations", {**person(21), "date": SAT, "time": "21:00", "partySize": 1})
ok("Service complet : refus", st == 409, d.get("error") if isinstance(d, dict) else d)

# 6. Fermeture exceptionnelle
sql(f"insert into date_overrides(date, service_name, closed, reason) values('{FRI}', null, true, 'Congés')")
st, d = call("GET", f"/api/availability?date={FRI}&party=2")
ok("Fermeture exceptionnelle respectée", not d["open"] and d["closedReason"] == "Congés")
sql(f"delete from date_overrides where date='{FRI}'")

# 7. Acompte + paiement réussi (webhook signé)
set_setting("deposit", {"mode": "PER_PERSON", "amountCents": 1000, "minimumCents": 0, "deductedFromBill": True})
st, d = call("GET", f"/api/availability?date={FRI}&party=3")
ok("Acompte calculé : 10 € × 3 = 30 €", d["deposit"] == 3000, d["deposit"])
st, d = call("POST", "/api/reservations", {**person(30), "date": FRI, "time": "19:30", "partySize": 3})
ref = d.get("reference")
rid, status, hold = sql(f"select id, status, hold_expires_at > now() from reservations where reference='{ref}'").split("|")
ok("Réservation avec acompte : places bloquées en attente de paiement", status == "PENDING_PAYMENT" and hold == "t")
ok("Stripe injoignable : client renvoyé vers sa réservation pour réessayer", "paiement=erreur" in d.get("redirect", ""))
cs = "cs_test_simulated_" + ref.replace("-", "")
sql(f"insert into payments(reservation_id, stripe_checkout_session_id, amount_cents, status) values({rid}, '{cs}', 3000, 'OPEN')")
evt = {"id": "evt_paid_1", "type": "checkout.session.completed", "object": "event", "data": {"object": {"id": cs, "object": "checkout.session", "payment_status": "paid", "payment_intent": "pi_test_1", "amount_total": 3000}}}
st, _ = webhook(evt)
r = sql(f"select status, deposit_paid_cents, hold_expires_at is null from reservations where id={rid}")
ok("Paiement confirmé par webhook → réservation confirmée", st == 200 and r == "CONFIRMED|3000|t", r)
webhook(evt)
evt2 = {**evt, "id": "evt_paid_dup"}
webhook(evt2)
r = sql(f"select deposit_paid_cents from reservations where id={rid}")
ok("Protection contre les doubles paiements (événement rejoué / doublon)", r == "3000", r)
ok("Historique de la réservation enregistré", int(sql(f"select count(*) from reservation_history where reservation_id={rid}")) >= 2)
ok("E-mail journalisé (SMTP absent → non envoyé, tracé)", int(sql(f"select count(*) from email_log where reservation_id={rid}")) >= 1)

# 8. Remboursement (webhook refund)
evt = {"id": "evt_ref_1", "type": "refund.created", "data": {"object": {"id": "re_test_1", "object": "refund", "amount": 1000, "payment_intent": "pi_test_1", "status": "succeeded", "reason": None}}}
st, _ = webhook(evt)
time.sleep(0.5)
r = sql(f"select p.status, p.refunded_cents, r.refunded_cents from payments p join reservations r on r.id=p.reservation_id where p.reservation_id={rid}")
ok("Remboursement partiel synchronisé", r == "PARTIALLY_REFUNDED|1000|1000", r)
webhook({**evt, "id": "evt_ref_2", "type": "refund.updated"})
time.sleep(0.5)
r = sql(f"select refunded_cents from payments where reservation_id={rid}")
ok("Mise à jour du remboursement sans double comptage", r == "1000", r)

# 9. Paiement échoué / expiré → places libérées
st, d = call("POST", "/api/reservations", {**person(40), "date": FRI, "time": "12:00", "partySize": 2})
rid2 = sql(f"select id from reservations where reference='{d['reference']}'")
cs2 = "cs_test_simulated_exp_" + rid2
sql(f"insert into payments(reservation_id, stripe_checkout_session_id, amount_cents, status) values({rid2}, '{cs2}', 2000, 'OPEN')")
webhook({"id": "evt_fail_1", "type": "checkout.session.async_payment_failed", "data": {"object": {"id": cs2, "object": "checkout.session"}}})
ok("Paiement refusé tracé", sql(f"select status from payments where stripe_checkout_session_id='{cs2}'") == "FAILED")
sql(f"update payments set status='OPEN' where stripe_checkout_session_id='{cs2}'")
webhook({"id": "evt_exp_1", "type": "checkout.session.expired", "data": {"object": {"id": cs2, "object": "checkout.session"}}})
ok("Session expirée → réservation expirée, places libérées", sql(f"select status from reservations where id={rid2}") == "EXPIRED")

# 10. Expiration automatique du blocage
st, d = call("POST", "/api/reservations", {**person(41), "date": SAT, "time": "12:00", "partySize": 2})
rid3 = sql(f"select id from reservations where reference='{d['reference']}'")
sql(f"update reservations set hold_expires_at = now() - interval '1 minute' where id={rid3}")
st, d = call("GET", f"/api/availability?date={SAT}&party=1")
ok("Blocage expiré libéré automatiquement", sql(f"select status from reservations where id={rid3}") == "EXPIRED")

# 11. Paiement tardif sur créneau devenu complet → remboursement automatique demandé
sql(f"update date_overrides set capacity=8 where date='{SAT}'")
cs3 = "cs_test_late_" + rid3
sql(f"insert into payments(reservation_id, stripe_checkout_session_id, amount_cents, status) values({rid3}, '{cs3}', 2000, 'OPEN')")
sql(f"update date_overrides set capacity=6 where date='{SAT}' and service_name='Soir'")
sql(f"insert into date_overrides(date, service_name, closed, capacity) values('{SAT}', 'Midi', false, 0)")
webhook({"id": "evt_late_1", "type": "checkout.session.completed", "data": {"object": {"id": cs3, "object": "checkout.session", "payment_status": "paid", "payment_intent": "pi_test_late", "amount_total": 2000}}})
ok("Paiement tardif sans place disponible → annulée (remboursement déclenché)", sql(f"select status from reservations where id={rid3}") == "CANCELLED")

# 12. Événements
sql(f"insert into events(slug,title,kind,date,start_time,capacity,booking_enabled,published,deposit_per_person_cents) values('karaoke-test','Soirée karaoké test','KARAOKE','{FRI}','21:00',10,true,true,0)")
eid = sql("select id from events where slug='karaoke-test'")
st, d = call("POST", "/api/reservations", {**person(50), "date": "2000-01-01", "time": "00:00", "partySize": 8, "eventId": int(eid)})
ok("Réservation pour un événement (sans acompte spécifique)", st == 200, d.get("error") if st != 200 else "")
st, d = call("POST", "/api/reservations", {**person(51), "date": "2000-01-01", "time": "00:00", "partySize": 3, "eventId": int(eid)})
ok("Capacité de l'événement respectée", st == 409, d.get("error"))
r = sql(f"select date, time from reservations where event_id={eid} limit 1")
ok("Date et heure imposées par l'événement", r == f"{FRI}|21:00", r)

# 12b. Limitation des tentatives
KEEP_LIMITS = True
sql("delete from rate_limits")
codes = [call("POST", "/api/reservations", {**person(60), "date": "2000-01-01", "time": "00:00", "partySize": 1})[0] for _ in range(22)]
ok("Limitation des soumissions abusives (429)", codes[0] != 429 and codes[-1] == 429, str(codes))
KEEP_LIMITS = False
sql("delete from rate_limits")

# 13. Formulaire de contact
st, d = call("POST", "/api/contact", {"name": "Marie", "email": "marie@example.com", "subject": "Anniversaire", "message": "Bonjour, je souhaite privatiser.", "consent": True, "token": form_token("contact"), "website": ""})
ok("Formulaire de contact", st == 200 and sql("select count(*) from contact_messages") != "0")

# 14. Tâche planifiée
st, d = call("GET", "/api/cron/cleanup", headers={"Authorization": "Bearer cron-test-secret-0123456789"}, origin=False)
ok("Tâche de maintenance protégée et fonctionnelle", st == 200 and "expiredHolds" in d)
st, _ = call("GET", "/api/cron/cleanup", origin=False)
ok("Tâche de maintenance refusée sans secret", st == 401)

failed = [n for n, c in results if not c]
print(f"\n{len(results) - len(failed)}/{len(results)} réussis")
sys.exit(1 if failed else 0)

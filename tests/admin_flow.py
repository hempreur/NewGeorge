import re, sys
from playwright.sync_api import sync_playwright, expect

BASE = "http://localhost:3100"
PW1 = "Fado-Lisboa-2026!"
PW2 = "Bacalhau#Nouveau77"
results = []
def ok(name, cond, extra=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f" — {extra}" if extra else ""))

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(accept_downloads=True, viewport={"width": 1366, "height": 900})
    page = ctx.new_page()

    # 1. Première installation
    page.goto(BASE + "/administration/connexion")
    ok("Redirection vers l'assistant tant qu'aucun admin", "/administration/configuration" in page.url)
    page.fill("input[name=setupToken]", "mauvais")
    page.fill("input[name=username]", "patron")
    page.fill("input[name=email]", "patron@example.com")
    page.fill("input[name=password]", PW1)
    page.fill("input[name=confirm]", PW1)
    page.click("button[type=submit]")
    page.wait_for_selector("p[role=alert]")
    ok("Jeton d'installation obligatoire", "jeton" in page.inner_text("p[role=alert]").lower())
    page.fill("input[name=setupToken]", "jeton-installation-test")
    page.fill("input[name=password]", "court")
    page.fill("input[name=confirm]", "court")
    page.click("button[type=submit]")
    page.wait_for_timeout(800)
    page.fill("input[name=password]", PW1)
    page.fill("input[name=confirm]", PW1)
    page.click("button[type=submit]")

    page.wait_for_selector("text=Votre code de récupération")
    code = page.locator(".select-all").inner_text().strip()
    ok("Code de récupération affiché (6×5)", re.fullmatch(r"([A-Z0-9]{5}-){5}[A-Z0-9]{5}", code), code[:5] + "…")
    page.screenshot(path="/tmp/shots/01-code-recuperation.png")
    with page.expect_download() as dl:
        page.click("text=Télécharger le PDF")
    d = dl.value
    path = d.path()
    ok("PDF du code téléchargé", open(path, "rb").read(5) == b"%PDF-", d.suggested_filename)
    cont = page.locator("text=Se connecter à l'administration")
    ok("Bouton bloqué tant que la conservation n'est pas confirmée", cont.is_disabled())
    page.check("input[type=checkbox]")
    cont.click()
    page.wait_for_url("**/connexion")
    page.fill("input[name=username]", "patron")
    page.fill("input[name=password]", PW1)
    page.click("button[type=submit]")
    page.wait_for_url(BASE + "/administration")
    page.wait_for_selector("h1:has-text('Tableau de bord')")
    ok("Accès au tableau de bord après installation", True)
    page.screenshot(path="/tmp/shots/02-dashboard.png", full_page=True)

    # 2. Assistant verrouillé
    page.goto(BASE + "/administration/configuration")
    ok("Assistant d'installation verrouillé", "/administration/configuration" not in page.url, page.url)

    # 3. Déconnexion / connexion
    page.goto(BASE + "/administration")
    page.click("text=Se déconnecter")
    page.wait_for_url("**/connexion")
    page.fill("input[name=username]", "patron")
    page.fill("input[name=password]", "mauvais-mot-de-passe")
    page.click("button[type=submit]")
    page.wait_for_selector("p[role=alert]")
    ok("Connexion refusée avec un mauvais mot de passe", "incorrect" in page.inner_text("p[role=alert]"))
    page.fill("input[name=password]", PW1)
    page.click("button[type=submit]")
    page.wait_for_url(BASE + "/administration")
    ok("Connexion administrateur", True)
    page.click("text=Se déconnecter")
    page.wait_for_url("**/connexion")

    # 4. Récupération par code
    page.goto(BASE + "/administration/recuperation")
    page.fill("input[name=username]", "patron")
    page.fill("input[name=code]", "AAAAA-BBBBB-CCCCC-DDDDD-EEEEE-FFFFF")
    page.fill("input[name=password]", PW2)
    page.fill("input[name=confirm]", PW2)
    page.click("button[type=submit]")
    page.wait_for_selector("p[role=alert]")
    ok("Code de récupération faux refusé", "incorrect" in page.inner_text("p[role=alert]"))
    page.fill("input[name=code]", code.lower())
    page.fill("input[name=password]", PW2)
    page.fill("input[name=confirm]", PW2)
    page.click("button[type=submit]")
    page.wait_for_selector("text=Mot de passe modifié")
    code2 = page.locator(".select-all").inner_text().strip()
    ok("Nouveau code généré après usage", code2 != code and len(code2) == 35)
    page.check("input[type=checkbox]")
    page.click("text=Accéder à l'administration")
    page.wait_for_url(BASE + "/administration")
    page.click("text=Se déconnecter")

    page.goto(BASE + "/administration/recuperation")
    page.fill("input[name=username]", "patron")
    page.fill("input[name=code]", code)
    page.fill("input[name=password]", PW1)
    page.fill("input[name=confirm]", PW1)
    page.click("button[type=submit]")
    page.wait_for_selector("p[role=alert]")
    ok("Ancien code invalidé (usage unique)", "incorrect" in page.inner_text("p[role=alert]"))

    page.goto(BASE + "/administration/connexion")
    page.fill("input[name=username]", "patron")
    page.fill("input[name=password]", PW2)
    page.click("button[type=submit]")
    page.wait_for_url(BASE + "/administration")
    ok("Connexion avec le nouveau mot de passe", True)
    ctx.storage_state(path="/tmp/admin_state.json")
    b.close()

failed = [n for n, c in results if not c]
print(f"\n{len(results) - len(failed)}/{len(results)} réussis")
sys.exit(1 if failed else 0)

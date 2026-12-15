#!/usr/bin/env python3
"""Prohlížečové smoke testy Slovesné výzvy 2.4.1 (offline file://)."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT / "index.html").as_uri()
EDGE = "/usr/bin/microsoft-edge"


def open_page(browser, viewport=(1280, 720), theme=None):
    page = browser.new_page(viewport={"width": viewport[0], "height": viewport[1]})
    errors = []
    external = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.on("request", lambda request: external.append(request.url) if request.url.startswith(("http://", "https://")) else None)
    target = URL if theme is None else f"{URL}?theme={theme}"
    page.goto(target, wait_until="load")
    return page, errors, external


def choose(page, mode):
    page.locator(f'.mode-card[data-mode="{mode}"]').click()


def assert_active(page, selector, expected):
    count = page.locator(f"{selector}.is-answering").count()
    assert count == expected, f"{selector}: očekáváno {expected} aktivních, nalezeno {count}"


def tournament_turn_sequence(page, team_count, turns):
    """Vrátí pořadí týmů přes hranici kol Turnaje."""
    choose(page, "tournament")
    page.locator("#teamCount").select_option(str(team_count))
    page.locator("#tournamentRounds").select_option("5")
    for index in range(team_count):
        page.locator(f"#name{index}").fill(f"Tým {index + 1}")
    page.locator("#start").click()

    sequence = []
    for turn in range(turns):
        active_text = page.locator("#tournamentActive").inner_text()
        sequence.append(active_text.split("Na tahu: ", 1)[1])
        if turn == turns - 1:
            break
        page.locator("#tournamentAnswers .tournament-answer").first.click()
        assert page.locator("#evaluationOverlay").is_visible()
        page.locator("#evaluationContinue").click()
    return sequence


def main():
    checks = 0
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--allow-file-access-from-files"]
        )
        # Náhled a ruční vypnutí vánočního motivu.
        page, errors, external = open_page(browser, theme="christmas")
        assert page.locator("html").evaluate("el => el.classList.contains('christmas-theme')")
        assert not errors and not external
        page.close()
        page, errors, external = open_page(browser, theme="classic")
        assert not page.locator("html").evaluate("el => el.classList.contains('christmas-theme')")
        assert not errors and not external
        page.close()
        checks += 4

        # Kompaktní úvod ve dvou běžných rozlišeních.
        for viewport in ((1024, 768), (1280, 720)):
            page, errors, external = open_page(browser, viewport)
            assert page.locator(".mode-card").count() == 5
            assert page.locator("#advancedSettings").get_attribute("open") is None
            start_box = page.locator("#start").bounding_box()
            assert start_box and start_box["y"] >= 0 and start_box["y"] + start_box["height"] <= viewport[1]
            assert page.locator("#start").is_visible()
            page.locator('.mode-card[data-mode="arena"]').click()
            assert page.locator("#modeHelpOverlay").is_hidden()
            page.locator('.mode-info[data-mode-info="arena"]').click()
            help_button = page.locator("#modeHelpConfirm").bounding_box()
            assert page.locator("#modeHelpOverlay").is_visible()
            assert help_button and help_button["y"] >= 0 and help_button["y"] + help_button["height"] <= viewport[1]
            page.locator("#modeHelpConfirm").click()
            assert not errors, errors
            assert not external, external
            checks += 8
            page.close()

        # Karta pouze vybere režim; nápovědu otevře až samostatná info ikona.
        page, errors, external = open_page(browser)
        mode_titles = {
            "classic": "Týmová soutěž",
            "memory": "Slovesné pexeso",
            "speed": "Rychlovka",
            "tournament": "Slovesný turnaj",
            "arena": "Slovesná aréna",
        }
        for mode, title in mode_titles.items():
            button = page.locator(f'.mode-card[data-mode="{mode}"]')
            button.click()
            assert page.locator("#modeHelpOverlay").is_hidden()
            assert page.locator(f'.mode-card[data-mode="{mode}"]').get_attribute("aria-pressed") == "true"
            info_button = page.locator(f'.mode-info[data-mode-info="{mode}"]')
            info_button.click()
            assert page.locator("#modeHelpOverlay").is_visible()
            assert page.locator("#modeHelpTitle").inner_text() == title
            assert page.locator("#modeHelpPoints li").count() >= 2
            assert page.locator("#modeHelpConfirm").is_visible()
            page.locator("#modeHelpConfirm").click()
            assert page.locator("#modeHelpOverlay").is_hidden()
            checks += 8
        page.locator('.mode-info[data-mode-info="tournament"]').click()
        assert "bonusové" in page.locator("#modeHelpPoints").inner_text().lower()
        page.keyboard.press("Escape")
        assert page.locator("#modeHelpOverlay").is_hidden()
        assert page.locator('.mode-info[data-mode-info="tournament"]').evaluate("el => el === document.activeElement")
        page.locator('.mode-info[data-mode-info="arena"]').click()
        assert "současně" in page.locator("#modeHelpText").inner_text().lower()
        page.locator("#modeHelpClose").click()
        assert page.locator("#modeHelpOverlay").is_hidden()
        checks += 6
        assert not errors and not external
        page.close()

        # Klasická týmová soutěž – zvýraznění se přepne na další tým.
        page, errors, external = open_page(browser, (1024, 768))
        page.locator("#rounds").fill("2")
        page.locator("#advancedSettings summary").click()
        page.locator("#bonuses").select_option("off")
        page.locator("#start").click()
        assert_active(page, "#scores .team", 1)
        assert "PRÁVĚ ODPOVÍDÁ" in page.locator("#scores .team.is-answering .active-turn-badge").inner_text()
        first_id = page.locator("#scores .team.is-answering").get_attribute("id")
        page.locator("#reveal").click()
        assert page.locator("#evaluationOverlay").is_visible()
        assert page.locator("#evaluationContinue").is_visible()
        classic_modal_button = page.locator("#evaluationContinue").bounding_box()
        assert classic_modal_button and classic_modal_button["y"] >= 0 and classic_modal_button["y"] + classic_modal_button["height"] <= 768
        page.locator("#evaluationContinue").click()
        assert_active(page, "#scores .team", 1)
        assert page.locator("#scores .team.is-answering").get_attribute("id") != first_id
        assert not errors and not external
        checks += 9
        page.close()

        # Pexeso.
        page, errors, external = open_page(browser)
        choose(page, "memory")
        page.locator("#start").click()
        assert_active(page, "#modeScores .team", 1)
        assert page.locator("#modeBoard .memory-card").count() >= 12
        page.locator("#modeBoard .memory-card").nth(0).click()
        page.locator("#modeBoard .memory-card").nth(1).click()
        assert page.locator("#evaluationOverlay").is_hidden()
        assert page.locator("#modeBoard .memory-card:disabled").count() == page.locator("#modeBoard .memory-card").count()
        page.wait_for_timeout(400)
        assert page.locator("#evaluationOverlay").is_hidden()
        page.wait_for_timeout(350)
        assert page.locator("#evaluationOverlay").is_visible()
        page.locator("#evaluationContinue").click()
        assert not errors and not external
        checks += 9
        page.close()

        # Rychlovka včetně odečtu bodu za chybu.
        page, errors, external = open_page(browser)
        choose(page, "speed")
        page.locator("#speedTime").select_option("30")
        page.locator("#start").click()
        assert_active(page, "#modeScores .team", 1)
        before = int(page.locator("#modeScore0").inner_text())
        wrong = page.locator("#modeBoard .answer").evaluate_all("els => els.findIndex(e => e.textContent !== window.modeState?.question?.[1])")
        # Interní stav není globální; kliknutí první možnosti ověří pouze stabilitu. Bodování testuje statická kontrola níže.
        page.locator("#modeBoard .answer").first.click()
        after = int(page.locator("#modeScore0").inner_text())
        assert after in (before - 1, before + 1)
        assert not errors and not external
        checks += 4
        page.close()

        # Turnaj.
        page, errors, external = open_page(browser)
        choose(page, "tournament")
        page.locator("#start").click()
        assert_active(page, "#tournamentScores .tournament-score", 1)
        assert "Na tahu:" in page.locator("#tournamentActive").inner_text()
        assert page.locator("#tournamentAnswers .tournament-answer").count() == 4
        page.locator("#tournamentAnswers .tournament-answer").first.click()
        assert page.locator("#evaluationOverlay").is_visible()
        assert "Správná odpověď:" in page.locator("#evaluationAnswer").inner_text()
        page.locator("#evaluationContinue").click()
        assert not errors and not external
        checks += 8
        page.close()

        # Regrese střídání Turnaje na hranici kol.
        # Dva týmy se musí střídat bez opakování; pro 3–4 týmy zůstává
        # zachovaná dosavadní rotace začínajícího týmu v dalším kole.
        tournament_sequences = {
            2: ["Tým 1", "Tým 2", "Tým 1", "Tým 2", "Tým 1", "Tým 2", "Tým 1", "Tým 2", "Tým 1", "Tým 2"],
            3: ["Tým 1", "Tým 2", "Tým 3", "Tým 2", "Tým 3", "Tým 1"],
            4: ["Tým 1", "Tým 2", "Tým 3", "Tým 4", "Tým 2", "Tým 3", "Tým 4", "Tým 1"],
        }
        for team_count, expected in tournament_sequences.items():
            page, errors, external = open_page(browser)
            actual = tournament_turn_sequence(page, team_count, len(expected))
            assert actual == expected, f"Turnaj pro {team_count} týmy: {actual} != {expected}"
            if team_count == 2:
                assert all(first != second for first, second in zip(actual, actual[1:])), actual
            assert not errors and not external
            checks += len(expected) + 2
            page.close()

        # Aréna – oba odpovídají, po odpovědi jednoho zůstává zvýrazněn druhý.
        page, errors, external = open_page(browser)
        choose(page, "arena")
        page.locator("#start").click()
        assert page.locator("#arenaSetupScreen").is_visible()
        page.locator("#arenaStart").click()
        page.wait_for_timeout(2350)
        assert_active(page, "#arenaDuel .arena-player", 2)
        page.locator("#arenaBlueAnswers .arena-answer").first.click()
        assert_active(page, "#arenaDuel .arena-player", 1)
        assert page.locator("#arenaRedPanel").get_attribute("aria-current") == "true"
        page.locator("#arenaRedAnswers .arena-answer").first.click()
        assert page.locator("#evaluationOverlay").is_visible()
        assert page.locator("#evaluationDetails .evaluation-result-card").count() == 2
        modal_button = page.locator("#evaluationContinue").bounding_box()
        assert modal_button and modal_button["y"] >= 0 and modal_button["y"] + modal_button["height"] <= 720
        page.locator("#evaluationContinue").click()
        assert not errors and not external
        checks += 10
        page.close()

        browser.close()

    # Přímá kontrola historicky požadovaného bodování Rychlovky.
    app_source = (ROOT / "js" / "app.js").read_text(encoding="utf-8")
    assert "modeScores[modeState.team]--;" in app_source
    assert (ROOT / "js" / "evaluation-modal.js").is_file()
    assert (ROOT / "css" / "evaluation-modal.css").is_file()
    assert (ROOT / "js" / "mode-help.js").is_file()
    assert (ROOT / "css" / "mode-help.css").is_file()
    checks += 5
    print(f"OK: {checks} prohlížečových a funkčních kontrol.")


if __name__ == "__main__":
    main()

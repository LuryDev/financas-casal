"""Teste de fumaça da interface, sem internet e sem Supabase de verdade.

Sobe um servidor local, troca o supabase-js por um banco falso em memória
(tests/stub-supabase.js) e percorre os fluxos principais num Chrome sem tela.
Rode com:  python3 -I tests/ui_smoke.py   (dentro da pasta do projeto)
"""
import datetime, json, pathlib, re, subprocess, sys, time
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright, expect

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CAP = RAIZ / "tests" / "capturas"
CAP.mkdir(exist_ok=True)
PORTA = 8765
BASE = f"http://localhost:{PORTA}"
erros = []

servidor = subprocess.Popen([sys.executable, "-m", "http.server", str(PORTA), "--bind", "127.0.0.1"],
                            cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)


def digitar(campo, digitos):
    """Digita no campo de dinheiro como a pessoa faria: limpa e digita só os números."""
    campo.click()
    campo.press("Control+A")
    campo.press("Backspace")
    campo.type(digitos)


def passo(msg):
    print("ok  ", msg)


try:
    with sync_playwright() as p:
        nav = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True,
                                args=["--no-sandbox"])
        ctx = nav.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              locale="pt-BR", timezone_id="America/Sao_Paulo")
        pg = ctx.new_page()
        pg.on("console", lambda m: erros.append(m.text) if m.type == "error" and "ERR_" not in m.text and "Failed to load resource" not in m.text else None)
        pg.on("pageerror", lambda e: erros.append(str(e)))

        stub = (RAIZ / "tests" / "stub-supabase.js").read_text()
        cfg = (RAIZ / "js" / "config.js").read_text() \
            .replace("__SUPABASE_URL__", "https://teste.supabase.co").replace("__SUPABASE_ANON_KEY__", "anon-teste")
        pg.route("**/@supabase/supabase-js@2/+esm", lambda r: r.fulfill(body=stub, content_type="application/javascript"))
        pg.route("**/js/config.js", lambda r: r.fulfill(body=cfg, content_type="application/javascript"))
        pg.route("**/fonts.googleapis.com/**", lambda r: r.fulfill(body="", content_type="text/css"))
        pg.route("**/fonts.gstatic.com/**", lambda r: r.abort())

        # serviço do CDI falso: 0,05% ao dia em todo dia útil do intervalo
        def cdi_falso(rota):
            q = dict(x.split("=") for x in rota.request.url.split("?")[1].split("&"))
            d, fim = datetime.date.fromisoformat(q["de"]), datetime.date.fromisoformat(q["ate"])
            dias = []
            while d <= fim:
                if d.weekday() < 5:
                    dias.append({"data": d.isoformat(), "pct": 0.05})
                d += datetime.timedelta(days=1)
            rota.fulfill(body=json.dumps(dias), content_type="application/json")
        pg.route("**/api/cdi?**", cdi_falso)

        # ── login
        pg.goto(BASE + "/")
        expect(pg.get_by_role("heading", name="Quem está entrando?")).to_be_visible()
        pg.screenshot(path=str(CAP / "01-login.png"))
        pg.get_by_role("button", name="Luiz").click()
        pg.locator("#senha").fill("errada")
        pg.get_by_role("button", name="Entrar").click()
        expect(pg.get_by_text("Senha incorreta.")).to_be_visible()
        passo("senha errada mostra erro")
        pg.locator("#senha").fill("senha-teste-1")
        pg.get_by_role("button", name="Entrar").click()
        expect(pg.get_by_text("Saldo do casal")).to_be_visible()
        passo("login do Luiz entra no app")

        # ── comemoração: a meta "Reserva" já estava batida e ele ainda não viu
        expect(pg.get_by_role("dialog")).to_be_visible()
        expect(pg.get_by_text("Parabéns pela conquista!")).to_be_visible()
        expect(pg.locator(".conq-meta")).to_have_text("Reserva de emergência")
        pg.wait_for_timeout(1800)
        pg.screenshot(path=str(CAP / "01b-conquista.png"))
        pg.get_by_role("button", name="Continuar").click()
        expect(pg.get_by_role("dialog")).to_have_count(0)
        passo("meta batida comemora no primeiro acesso")

        # saldo: contas 3000+0+150, +6200 -480,90 -1500 (ct1), -162 (ct2), -250+100 retirada
        # ct1 = 3000 + 6200 - 480.90 - 1500 - 250 + 100 = 7069.10 ; ct2 = -162 ; ct3 = 150 -> 7057.10
        pg.wait_for_timeout(1300)
        expect(pg.locator(".hero-valor")).to_have_text("R$ 7.057,10")
        passo("saldo do casal calculado: R$ 7.057,10")
        pg.screenshot(path=str(CAP / "02-inicio.png"), full_page=True)

        # ── cofrinho: leitura do app + estimativa pelo CDI
        hoje = datetime.datetime.now(ZoneInfo("America/Sao_Paulo")).date()
        leitura_dia = hoje - datetime.timedelta(days=7)
        pg.get_by_role("button", name="Registrar o rendimento do cofrinho").click()
        pg.get_by_role("button", name="Registrar a primeira leitura").click()
        digitar(pg.locator("input.dinheiro").nth(0), "162132")
        digitar(pg.locator("input.dinheiro").nth(1), "1026")
        pg.locator("input[type=date]").fill(leitura_dia.isoformat())
        pg.get_by_role("button", name="Registrar leitura").last.click()
        expect(pg.get_by_text("Leitura registrada")).to_be_visible()
        # estimativa esperada: rende o saldo dia a dia (dias úteis antes de hoje) e soma o que entrou e saiu
        # da Conta conjunta no sistema depois da leitura (cartão e dinheiro ficam de fora)
        dia = lambda n: hoje - datetime.timedelta(days=n)
        mov = {dia(5): -25000, dia(3): -48090, dia(2): 10000, dia(0): -150000}
        saldo, movimentado, d = 162132, 0, leitura_dia + datetime.timedelta(days=1)
        while d <= hoje:
            if d < hoje and d.weekday() < 5 and saldo > 0:
                saldo = round(saldo * (1 + 0.0005 * 1.3))
            saldo += mov.get(d, 0)
            movimentado += mov.get(d, 0)
            d += datetime.timedelta(days=1)
        ganho = saldo - 162132 - movimentado
        esperado = f"{(1026 + ganho) / 100:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
        expect(pg.locator(".hc-valor")).to_have_text("R$ 10,26")
        expect(pg.locator(".hc-est")).to_contain_text(f"hoje ≈ R$ {esperado}")
        passo(f"cofrinho: leitura R$ 10,26 e estimativa de hoje R$ {esperado}")
        expect(pg.get_by_text("Estimativa:")).to_be_visible()
        expect(pg.get_by_text("já foi somado")).to_be_visible()
        expect(pg.get_by_text("Rendeu no total")).to_be_visible()
        pg.screenshot(path=str(CAP / "02c-cofrinho.png"))
        pg.get_by_role("button", name="Ajustes").click()
        expect(pg.get_by_label("Conta conjunta")).to_be_checked()
        expect(pg.get_by_label("Cartão de crédito")).not_to_be_checked()
        pg.screenshot(path=str(CAP / "02d-ajustes-cofrinho.png"))
        passo("ajustes: só a conta conjunta fica no cofrinho por padrão")
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(500)
        pg.screenshot(path=str(CAP / "02b-inicio-cofrinho.png"))
        pg.locator(".hero-cofrinho").click()
        # segunda leitura (hoje) vira a base: nada a estimar
        pg.get_by_role("button", name="Registrar leitura").last.click()
        digitar(pg.locator("input.dinheiro").nth(0), "170000")
        digitar(pg.locator("input.dinheiro").nth(1), "1400")
        pg.get_by_role("button", name="Registrar leitura").last.click()
        expect(pg.get_by_text("Leitura registrada")).to_be_visible()
        pg.wait_for_timeout(500)
        expect(pg.locator(".hc-valor")).to_have_text("R$ 14,00")
        expect(pg.get_by_text("A leitura é de hoje")).to_be_visible()
        expect(pg.get_by_text("desde a anterior")).to_be_visible()
        passo("segunda leitura atualiza o quadro e o histórico")
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(400)

        # ── nova despesa pelo botão +
        pg.get_by_role("button", name="Novo lançamento").click()
        digitar(pg.locator("input.dinheiro"), "4500")
        expect(pg.locator("input.dinheiro")).to_have_value("R$ 45,00")
        pg.get_by_placeholder("Ex.: mercado da semana").fill("Pizza de sexta")
        pg.get_by_role("radio", name="Restaurantes").click()
        pg.get_by_role("radio", name="Manuela").click()
        expect(pg.get_by_text("Luiz fica devendo R$ 22,50 a Manuela.")).to_be_visible()
        passo("dica de divisão: Luiz fica devendo R$ 22,50 a Manuela")
        pg.screenshot(path=str(CAP / "03-nova-despesa.png"))
        pg.get_by_role("button", name="Salvar despesa").click()
        expect(pg.get_by_text("Despesa registrada")).to_be_visible()
        passo("despesa salva")

        # ── lançamentos
        pg.get_by_role("button", name="Lançamentos").click()
        expect(pg.get_by_role("button", name="Pizza de sexta")).to_be_visible()
        pg.wait_for_timeout(900)
        pg.screenshot(path=str(CAP / "04-lancamentos.png"), full_page=True)
        pg.get_by_placeholder("Buscar por descrição").fill("aluguel")
        expect(pg.get_by_role("button", name="Pizza de sexta")).to_have_count(0)
        expect(pg.get_by_role("button", name="Aluguel")).to_be_visible()
        passo("lista e busca de lançamentos")
        pg.get_by_placeholder("Buscar por descrição").fill("")

        # ── acerto: divisão e retiradas
        pg.get_by_role("button", name="Acerto").click()
        expect(pg.get_by_text("Divisão dos gastos")).to_be_visible()
        # Luiz pagou 480,90 (Manuela deve 240,45); Manuela pagou 162+1500+45 (Luiz deve 81+750+22,50=853,50) -> Luiz deve 613,05
        expect(pg.locator(".meio strong")).to_have_text("R$ 613,05")
        passo("divisão: Luiz deve R$ 613,05 a Manuela")
        pg.wait_for_timeout(1200)
        pg.screenshot(path=str(CAP / "05-acerto.png"), full_page=True)

        # registrar devolução parcial da retirada da Manuela (restam 150)
        pg.get_by_role("button", name="Presente da minha mãe").click()
        expect(pg.get_by_text("Falta voltar")).to_be_visible()
        pg.screenshot(path=str(CAP / "06-retirada.png"))
        pg.get_by_role("button", name="Registrar devolução").click()
        digitar(pg.locator("input.dinheiro"), "5000")
        pg.get_by_role("button", name="Registrar devolução").last.click()
        expect(pg.get_by_text("Devolução registrada")).to_be_visible()
        pg.wait_for_timeout(500)
        expect(pg.locator(".bilhete-valor b").first).to_have_text("R$ 100,00")
        passo("devolução parcial abate: faltam R$ 100,00")

        # nova retirada com valor a devolver menor
        pg.get_by_role("button", name="Nova retirada").first.click()
        digitar(pg.locator("input.dinheiro").first, "30000")
        pg.get_by_placeholder("Para que foi? Ex.: presente da minha mãe").fill("Conserto do carro")
        pg.get_by_role("button", name="Registrar retirada").click()
        expect(pg.get_by_text("Retirada registrada")).to_be_visible()
        pg.wait_for_timeout(400)
        expect(pg.get_by_role("button", name="Conserto do carro")).to_be_visible()
        passo("nova retirada registrada")

        # acerto da divisão
        pg.get_by_role("button", name="Registrar acerto").click()
        pg.get_by_role("button", name="Registrar acerto").last.click()
        expect(pg.get_by_text("Acerto registrado")).to_be_visible()
        pg.wait_for_timeout(400)
        expect(pg.locator(".meio .em-dia")).to_have_text("Em dia")
        passo("acerto total deixa a divisão em dia")

        # ── metas
        pg.get_by_role("button", name="Metas").click()
        expect(pg.get_by_text("Viagem de fim de ano")).to_be_visible()
        pg.wait_for_timeout(1300)
        pg.screenshot(path=str(CAP / "07-metas.png"), full_page=True)
        # meta batida: verde e sem clique
        batida = pg.locator(".meta.completa")
        expect(batida).to_have_count(1)
        expect(batida).to_contain_text("Reserva de emergência")
        assert batida.evaluate("e => e.tagName") == "DIV", "meta batida não pode ser botão"
        batida.click(force=True)
        expect(pg.get_by_role("button", name="Guardar valor")).to_have_count(0)
        passo("meta batida fica verde e não abre")
        pg.get_by_role("button", name="Viagem de fim de ano").click()
        pg.get_by_role("button", name="Guardar valor").click()
        # dinheiro de uma meta é só dela: não dá para guardar mais do que está livre nem mais do que falta
        digitar(pg.locator("input.dinheiro"), "99999999")
        pg.get_by_role("button", name="Confirmar").click()
        expect(pg.get_by_text("Esta meta só precisa de mais")).to_be_visible()
        digitar(pg.locator("input.dinheiro"), "75000")
        pg.get_by_role("button", name="Confirmar").click()
        expect(pg.get_by_text("Valor guardado na meta")).to_be_visible()
        pg.wait_for_timeout(500)
        expect(pg.get_by_text("R$ 2.000,00", exact=True).first).to_be_visible()
        passo("aporte na meta soma ao progresso")

        pg.wait_for_timeout(600)
        # meta nova batida com o app aberto: comemora na hora
        pg.locator(".topo-pagina").get_by_role("button", name="Nova meta").click()
        pg.get_by_placeholder("Ex.: viagem de fim de ano").fill("Cinema")
        digitar(pg.locator("input.dinheiro"), "10000")
        pg.get_by_role("button", name="Criar meta").click()
        expect(pg.get_by_text("Meta criada")).to_be_visible()
        pg.get_by_role("button", name="Cinema").click()
        pg.get_by_role("button", name="Guardar valor").click()
        digitar(pg.locator("input.dinheiro"), "10000")
        pg.get_by_role("button", name="Confirmar").click()
        expect(pg.get_by_role("dialog").filter(has_text="Parabéns pela conquista!")).to_be_visible()
        expect(pg.locator(".conq-meta")).to_have_text("Cinema")
        pg.get_by_role("button", name="Continuar").click()
        expect(pg.locator(".meta.completa")).to_have_count(2)
        pg.screenshot(path=str(CAP / "07b-metas-verdes.png"), full_page=True)
        passo("meta batida com o app aberto comemora na hora")

        # ── mais
        pg.get_by_role("button", name="Mais").click()
        expect(pg.get_by_text("Contas e cartões")).to_be_visible()
        pg.wait_for_timeout(900)
        pg.screenshot(path=str(CAP / "08-mais.png"), full_page=True)

        # ── desktop
        pg.set_viewport_size({"width": 1280, "height": 860})
        pg.get_by_role("button", name="Início").click()
        pg.wait_for_timeout(1400)
        pg.screenshot(path=str(CAP / "09-desktop-inicio.png"))
        pg.get_by_role("button", name="Acerto").click()
        pg.wait_for_timeout(1000)
        pg.screenshot(path=str(CAP / "10-desktop-acerto.png"))

        # ── sair
        pg.get_by_role("button", name="Mais").click()
        pg.get_by_role("button", name="Sair").click()
        expect(pg.get_by_role("heading", name="Quem está entrando?")).to_be_visible()
        passo("sair volta para o login")
        nav.close()
finally:
    servidor.terminate()

if erros:
    print("ERROS NO CONSOLE:")
    for e in erros:
        print(" -", e)
    sys.exit(1)
print("\nTodos os fluxos passaram, sem erros no console.")

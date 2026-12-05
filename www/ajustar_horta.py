#!/usr/bin/env python3
# ajustar_horta.py - aumenta a área de plantio no celular deitado.
#
# Uso, de dentro de E:\HortaFeliz\www\ :
#   python ajustar_horta.py             -> só confere
#   python ajustar_horta.py --aplicar   -> faz backup (jogo.backup5.js) e altera
#
# Em telas com altura até 520 px, o tamanho do canteiro passa a ser
# altura da tela x FIELD_PHONE. Para ajustar depois, mude FIELD_PHONE
# no jogo.js (0.14 menor, 0.16 padrão, 0.18 maior).

import os
import re
import shutil
import subprocess
import sys

ARQ = "jogo.js"
APLICAR = "--aplicar" in sys.argv


def node_ok(caminho):
    try:
        r = subprocess.run(["node", "--check", caminho], capture_output=True, text=True)
    except FileNotFoundError:
        return None, "node não encontrado, conferência de sintaxe pulada"
    return r.returncode == 0, (r.stderr or "").strip()


def main():
    if not os.path.isfile(ARQ):
        sys.exit("Não achei %s aqui. Rode dentro de E:\\HortaFeliz\\www\\" % ARQ)
    with open(ARQ, encoding="utf-8", newline="") as f:
        src = f.read()

    if "FIELD_PHONE" in src:
        sys.exit("Já aplicado (FIELD_PHONE existe no jogo.js). Para ajustar, edite o valor lá.")

    # 1) constante, logo depois de FIELD_DY
    ref = "var FIELD_DY = 18;"
    if src.count(ref) != 1:
        sys.exit("Não achei '%s' uma única vez. Nada foi alterado." % ref)
    texto = src.replace(
        ref,
        ref
        + "\n  /* Celular deitado (altura até 520 px): tamanho do canteiro = altura da tela x este valor. */"
        + "\n  var FIELD_PHONE = 0.16;",
        1,
    )

    # 2) conta do tamanho dentro do layout() do assets
    pad = re.compile(
        r"var tw = Math\.max\(\s*36,\s*Math\.floor\(Math\.max\(44, Math\.min\(\(W \* 0\.96\) / R, \(H - 300\) / 3\)\) \* k\),\s*\);"
    )
    achados = pad.findall(texto)
    if len(achados) != 1:
        sys.exit("Não achei a conta do tamanho (achei %d vezes). Nada foi alterado." % len(achados))
    texto = pad.sub(
        lambda m: m.group(0)
        + "\n    /* celular deitado: o tamanho segue a altura da tela */"
        + "\n    if (H <= 520) tw = Math.max(48, Math.floor(H * FIELD_PHONE));",
        texto,
        count=1,
    )
    print("[ok] constante FIELD_PHONE adicionada")
    print("[ok] conta do tamanho ajustada para telas baixas")
    print("Tamanho: %d -> %d caracteres" % (len(src), len(texto)))

    tmp = "jogo.novo.tmp.js"
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        f.write(texto)
    ok, info = node_ok(tmp)
    os.remove(tmp)
    if ok is None:
        print("Aviso: " + info)
    elif not ok:
        sys.exit("A conferência de sintaxe FALHOU, nada foi alterado:\n" + info)
    else:
        print("Conferência de sintaxe (node --check): ok")

    if not APLICAR:
        print("\nSimulação concluída. Para aplicar: python ajustar_horta.py --aplicar")
        return

    bk, n = "jogo.backup5.js", 5
    while os.path.exists(bk):
        n += 1
        bk = "jogo.backup%d.js" % n
    shutil.copy2(ARQ, bk)
    with open(ARQ, "w", encoding="utf-8", newline="") as f:
        f.write(texto)
    print("\nPronto. Backup em %s." % bk)
    print("Para desfazer: copie %s por cima de %s." % (bk, ARQ))


main()

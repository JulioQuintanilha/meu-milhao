# Meu Milhão (Android)

App de controle de gastos com a caixinha do milhão. Funciona offline e guarda os dados no próprio celular, num arquivo privado do app (com uma cópia de segurança automática).

## O que tem

- **Início:** gasto do mês, saldo em conta e previsão para o fim do mês, limites por categoria, contas a pagar.
- **Extrato:** lançamentos do mês com busca e filtros.
- **Fixas:** contas e receitas que se repetem (mudanças valem do mês atual em diante) e parcelas em andamento.
- **Resumo:** receitas e despesas mês a mês no ano e para onde foi o dinheiro.
- **Caixinha:** reserva de emergência, simulador até a meta (valor nominal ou valor de hoje, aporte crescente) e ajuste ao saldo real do investimento.
- **Menu:** saldo em conta, categorias, limites, meta e rendimento, backup em arquivo.

## Gerar o APK

O workflow `Gerar APK` compila a cada push na `main` e publica o `MeuMilhao.apk` em *Releases*. Ele precisa de dois segredos no repositório: `KEYSTORE_B64` (a chave em base64) e `KEYSTORE_PASS` (a senha).

No PC: coloque a chave em `app/release.jks`, defina `KEYSTORE_PASS` e rode `./gradlew assembleRelease`.

## Onde mexer

- Interface: `app/src/main/assets/` (`index.html`, `app.css`, `app.js`). Dá para abrir o `index.html` direto no navegador do PC para testar; fora do app os dados ficam no navegador.
- Parte nativa: `app/src/main/java/com/julio/meumilhao/MainActivity.java`.

## Importante

- Use sempre a mesma chave de assinatura: com outra, o Android não instala a atualização por cima, e desinstalar apaga os dados.
- Faça backup pelo menu antes de trocar de celular.

# Medição de uso

**Já está instalado e funcionando desde 14/10/2026.** O que segue é o
registro de como foi montado, para refazer ou mexer depois.

Dez minutos, uma vez só. Não precisa de conta nova nem de cartão.
Tudo roda dentro da sua conta Google: uma planilha guarda os eventos e o
próprio Google manda o e-mail toda segunda-feira às 8h.

## 1. Criar a planilha

1. Abra <https://sheets.new>.
2. Dê um nome a ela, por exemplo `Simulado Arrais, uso`.

## 2. Colar o script

1. Na planilha, menu **Extensões > Apps Script**.
2. Apague o `function myFunction() {}` que vem de exemplo.
3. Cole todo o conteúdo de [`Codigo.gs`](Codigo.gs).
4. Salve (ícone de disquete).

## 3. Autorizar e agendar

1. No topo, escolha a função **instalar** e clique em **Executar**.
2. O Google vai pedir autorização. Como o script é seu e não foi publicado
   na loja, ele mostra um aviso de "app não verificado": clique em
   **Avançado > Acessar (nome do projeto)** e depois em **Permitir**.
3. Se der certo, chega um e-mail de confirmação na hora.

Isso cria a aba `eventos` na planilha e agenda o relatório de segunda-feira.

## 4. Publicar o endereço que recebe os dados

1. Botão azul **Implantar > Nova implantação**.
2. No engrenagem ao lado de "Selecione o tipo", escolha **App da Web**.
3. Preencha:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
4. **Implantar** e copie a **URL do app da Web**. Ela termina em `/exec`.

A opção "Qualquer pessoa" é necessária: quem acessa o simulado não está logado
no Google. Mesmo assim ninguém consegue ler a planilha, o script só aceita
gravar.

## 5. Ligar no simulado

Mande essa URL para mim. Eu coloco na linha `const MEDIR_URL = "";` do
`index.html`, publico, e a partir daí a contagem começa.

Se preferir fazer você mesmo: é só colar a URL entre as aspas, salvar e subir.

## Depois

- Para ver o relatório sem esperar segunda, rode a função **testarRelatorio**.
- Os dados crus ficam na aba `eventos`, uma linha por evento.
- Para mudar o destinatário, edite `var PARA` no topo do script.
- Se um dia mexer no `Codigo.gs`, lembre de **Implantar > Gerenciar implantações**
  e salvar uma **nova versão**, senão o endereço continua servindo o código antigo.

## O que é coletado

Nada que identifique o aluno. Cada navegador sorteia um número aleatório na
primeira visita, que serve só para não contar a mesma pessoa duas vezes na
semana. Vão para a planilha: quando, qual simulado, quantos acertos, de quantas,
quanto tempo levou e o aproveitamento por matéria. Não há nome, e-mail, IP nem
localização.


## Armadilha do editor do Apps Script

O seletor de função da barra superior não obedece a clique nem a teclado quando
dirigido por automação, e roda a função errada em silêncio. Por isso `instalar()`
é a **primeira** função do arquivo: o editor sempre seleciona a primeira por
padrão, então basta apertar Executar. Se for reordenar o arquivo, mantenha
`instalar()` no topo.

Sintoma de ter rodado a função errada: a execução conclui em 1 segundo, sem erro,
e nada acontece. `doPost` sem requisição cai no `catch` e termina limpo.

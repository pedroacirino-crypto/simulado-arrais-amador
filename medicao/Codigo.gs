/**
 * Medição de uso do simulado Arrais-Amador.
 *
 * Duas pontas num arquivo só:
 *   doPost()           recebe os eventos que a página manda e grava na aba "eventos"
 *   relatorioSemanal() resume os últimos 7 dias e manda por e-mail
 *
 * É um projeto avulso do Apps Script (não vinculado à planilha), que abre a
 * planilha pelo ID em PLANILHA. Rodar instalar() uma vez cria o cabeçalho e
 * agenda o e-mail de segunda-feira. Ver COMO-INSTALAR.md.
 *
 * Não guarda nada que identifique o aluno. O "vid" é um número aleatório que o
 * navegador dele sorteia na primeira visita, serve só para não contar a mesma
 * pessoa duas vezes na mesma semana.
 */

var PLANILHA = '1wMnl1Guq_Kqp5WBsWs8LYGEFTlhJmCEEezJ2Vq0d7kI';  // Simulado Arrais, uso
var ABA = 'eventos';
var PARA = 'pedroacirino@gmail.com';
var APROVACAO = 50;   // percentual mínimo da prova real
var MIN_TEMA = 10;    // questões mínimas para uma matéria entrar no ranking

var COLUNAS = ['quando', 'evento', 'vid', 'qual', 'acertos', 'total', 'pct', 'segundos', 'temas'];


// ======================= INSTALAÇÃO =======================

/** Rodar uma vez. Cria a aba, agenda o e-mail e remove agendamento repetido. */
function instalar() {
  aba_();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'relatorioSemanal') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('relatorioSemanal')
    .timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8)
    .inTimezone('America/Sao_Paulo')
    .create();
  MailApp.sendEmail({
    to: PARA,
    subject: 'Simulado Arrais: medição instalada',
    htmlBody: '<div style="background:#ffffff;color:#1c2b3a;font-family:Arial,sans-serif;padding:16px">'
      + '<p>Está funcionando. O primeiro relatório chega na segunda-feira às 8h.</p></div>'
  });
}

/** Atalho para ver o relatório agora, sem esperar segunda. */
function testarRelatorio() { relatorioSemanal(); }


// ======================= COLETA =======================

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    aba_().appendRow([
      new Date(),
      txt_(d.ev, 20),
      txt_(d.vid, 40),
      txt_(d.qual, 20),
      num_(d.acertos),
      num_(d.total),
      num_(d.pct),
      Math.round(num_(d.ms) / 1000),
      txt_(JSON.stringify(d.temas || {}), 2000)
    ]);
  } catch (err) {
    // um evento perdido não pode virar erro na tela do aluno
  }
  return ContentService.createTextOutput('ok');
}

function txt_(v, max) { return String(v === undefined || v === null ? '' : v).slice(0, max); }
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }

function aba_() {
  var p = SpreadsheetApp.openById(PLANILHA);
  var a = p.getSheetByName(ABA);
  if (!a) {
    a = p.insertSheet(ABA);
    a.appendRow(COLUNAS);
    a.setFrozenRows(1);
  }
  return a;
}


// ======================= RELATÓRIO =======================

function relatorioSemanal() {
  var agora = new Date();
  var semana = resumir_(agora, 0);
  var anterior = resumir_(agora, 7);
  MailApp.sendEmail({
    to: PARA,
    subject: 'Simulado Arrais: ' + semana.simulados + ' simulados, ' + semana.aparelhos + ' aparelhos',
    htmlBody: montarEmail_(semana, anterior, agora)
  });
}

/** Resume a janela de 7 dias que termina "atras" dias antes de hoje. */
function resumir_(agora, atras) {
  var fim = new Date(agora.getTime() - atras * 864e5);
  var ini = new Date(fim.getTime() - 7 * 864e5);

  var dados = aba_().getDataRange().getValues();
  var r = {
    acessos: 0, simulados: 0, segundos: 0, somaPct: 0, aprovados: 0,
    vids: {}, aparelhos: 0, nota: 0, medioSeg: 0, aprovacao: 0, temas: {}
  };

  for (var i = 1; i < dados.length; i++) {
    var L = dados[i];
    var quando = L[0] instanceof Date ? L[0] : new Date(L[0]);
    if (!(quando >= ini && quando < fim)) continue;

    if (L[2]) r.vids[L[2]] = true;
    if (L[1] === 'abrir') r.acessos++;
    if (L[1] !== 'fim') continue;

    r.simulados++;
    r.segundos += num_(L[7]);
    r.somaPct += num_(L[6]);
    if (num_(L[6]) >= APROVACAO) r.aprovados++;

    try {
      var t = JSON.parse(L[8] || '{}');
      for (var nome in t) {
        if (!r.temas[nome]) r.temas[nome] = { ok: 0, n: 0 };
        r.temas[nome].ok += num_(t[nome].ok);
        r.temas[nome].n += num_(t[nome].n);
      }
    } catch (err) { /* linha antiga ou torta, ignora */ }
  }

  r.aparelhos = Object.keys(r.vids).length;
  r.nota = r.simulados ? Math.round(r.somaPct / r.simulados) : 0;
  r.medioSeg = r.simulados ? Math.round(r.segundos / r.simulados) : 0;
  r.aprovacao = r.simulados ? Math.round(100 * r.aprovados / r.simulados) : 0;
  return r;
}

/** As matérias com pior aproveitamento, com volume suficiente para significar algo. */
function pioresTemas_(temas, quantos) {
  return Object.keys(temas)
    .filter(function (t) { return temas[t].n >= MIN_TEMA; })
    .map(function (t) { return { nome: t, pct: Math.round(100 * temas[t].ok / temas[t].n), n: temas[t].n }; })
    .sort(function (a, b) { return a.pct - b.pct; })
    .slice(0, quantos);
}

function dur_(seg) {
  if (!seg) return '0min';
  var h = Math.floor(seg / 3600), m = Math.round(seg % 3600 / 60);
  return (h ? h + 'h ' : '') + m + 'min';
}

/** Variação contra a semana anterior, já escrita. */
function delta_(hoje, antes, sufixo) {
  if (!antes && !hoje) return '';
  if (!antes) return ' <span style="color:#1a7f37">(novo)</span>';
  var d = hoje - antes;
  if (d === 0) return ' <span style="color:#6a737d">(igual)</span>';
  var cor = d > 0 ? '#1a7f37' : '#b42318';
  return ' <span style="color:' + cor + '">(' + (d > 0 ? '+' : '') + d + (sufixo || '') + ')</span>';
}

function montarEmail_(s, a, agora) {
  var fmt = function (d) { return Utilities.formatDate(d, 'America/Sao_Paulo', 'dd/MM'); };
  var ini = new Date(agora.getTime() - 7 * 864e5);

  if (!s.acessos && !s.simulados) {
    return '<div style="background:#ffffff;color:#1c2b3a;font-family:Arial,sans-serif;padding:16px">'
      + '<h2 style="margin:0 0 8px">Simulado Arrais-Amador</h2>'
      + '<p style="color:#5f7285;margin:0 0 16px">' + fmt(ini) + ' a ' + fmt(agora) + '</p>'
      + '<p>Nenhum acesso nesta semana.</p></div>';
  }

  var linha = function (rotulo, valor, extra) {
    return '<tr>'
      + '<td style="padding:6px 12px 6px 0;color:#5f7285">' + rotulo + '</td>'
      + '<td style="padding:6px 0;font-weight:bold">' + valor + (extra || '') + '</td>'
      + '</tr>';
  };

  var h = '<div style="background:#ffffff;color:#1c2b3a;font-family:Arial,sans-serif;padding:16px;max-width:560px">'
    + '<h2 style="margin:0 0 4px">Simulado Arrais-Amador</h2>'
    + '<p style="color:#5f7285;margin:0 0 16px">' + fmt(ini) + ' a ' + fmt(agora) + ', comparado com a semana anterior</p>'
    + '<table style="border-collapse:collapse;font-size:15px">'
    + linha('Aparelhos diferentes', s.aparelhos, delta_(s.aparelhos, a.aparelhos))
    + linha('Aberturas do app', s.acessos, delta_(s.acessos, a.acessos))
    + linha('Simulados concluídos', s.simulados, delta_(s.simulados, a.simulados))
    + linha('Nota média', s.nota + '%', delta_(s.nota, a.nota, ' p.p.'))
    + linha('Passariam na prova', s.aprovacao + '%', delta_(s.aprovacao, a.aprovacao, ' p.p.'))
    + linha('Tempo total de estudo', dur_(s.segundos))
    + linha('Tempo médio por simulado', dur_(s.medioSeg))
    + '</table>';

  var piores = pioresTemas_(s.temas, 5);
  if (piores.length) {
    h += '<h3 style="margin:20px 0 6px;font-size:15px">Matérias com mais erro</h3>'
      + '<table style="border-collapse:collapse;font-size:14px">';
    piores.forEach(function (t) {
      h += '<tr>'
        + '<td style="padding:4px 12px 4px 0">' + t.nome + '</td>'
        + '<td style="padding:4px 12px 4px 0;font-weight:bold">' + t.pct + '%</td>'
        + '<td style="padding:4px 0;color:#5f7285">' + t.n + ' questões</td>'
        + '</tr>';
    });
    h += '</table>'
      + '<p style="color:#5f7285;font-size:13px;margin:8px 0 0">'
      + 'Só entram matérias com ' + MIN_TEMA + ' questões ou mais na semana.</p>';
  }

  h += '<p style="color:#5f7285;font-size:13px;margin:20px 0 0">'
    + 'Dados anônimos. Aparelho e pessoa não são a mesma coisa: quem usa celular e computador conta duas vezes.</p>'
    + '</div>';
  return h;
}


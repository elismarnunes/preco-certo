/* Preço Certo — lógica pura (sem interface): interpretar fala, ler cupom e comparar.
   Funciona no navegador (globais) e no Node (module.exports) para testes. */
(function (root) {
  'use strict';

  // ---------- utilidades ----------
  function semAcento(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function PC_arredStr(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  function arred(v) { return Math.round((Number(v) || 0) * 100) / 100; }
  function brl(v) {
    return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function fmtPeso(q) {
    q = Number(q) || 0;
    return q < 1 ? Math.round(q * 1000) + ' g' : q.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) + ' kg';
  }
  // "260g" -> {qtd:0.26, porPeso:true}; "1,5kg" -> 1.5 ; "3" -> 3
  function lerQtd(s) {
    s = String(s || '').toLowerCase().trim();
    if (/\d\s*(g|gr|gramas?)$/.test(s)) return { qtd: num(s) / 1000, porPeso: true };
    if (/\d\s*(kg|quilos?|kilos?)$/.test(s)) return { qtd: num(s), porPeso: true };
    var q = num(s);
    return { qtd: q > 0 ? q : 1, porPeso: q > 0 && !Number.isInteger(q) };
  }
  function fmtQtd(q) {
    q = Number(q) || 0;
    return Number.isInteger(q) ? String(q) : q.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  }
  // Converte "25,90" / "1.234,56" / "25.90" / "1,250" em número
  function num(s) {
    if (typeof s === 'number') return s;
    s = String(s || '').replace(/\s/g, '').replace(/[^\d.,-]/g, '');
    if (!s) return NaN;
    var c = s.lastIndexOf(','), p = s.lastIndexOf('.');
    if (c >= 0 && p >= 0) {
      if (c > p) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (c >= 0) {
      s = s.replace(/\./g, '').replace(',', '.');
    }
    return parseFloat(s);
  }

  // ---------- números por extenso ----------
  var UNID = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
    dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
  var DEZ = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, cinqüenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
  var CEM = { cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500,
    seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };
  function valorPalavra(w) {
    if (w in UNID) return UNID[w];
    if (w in DEZ) return DEZ[w];
    if (w in CEM) return CEM[w];
    if (/^\d+$/.test(w)) return parseInt(w, 10);
    return null;
  }
  function casa(v) { return v >= 100 ? 100 : v >= 10 ? 10 : 1; }

  // "vinte e cinco reais e noventa" -> "25 reais e 90"; "dez e noventa" -> "10 e 90"
  function extensoParaDigitos(texto) {
    var t = semAcento(texto.toLowerCase());
    var toks = t.split(/\s+/).filter(Boolean);
    var out = [], i = 0;
    while (i < toks.length) {
      var v = (/^\d+$/.test(toks[i])) ? null : valorPalavra(toks[i]);
      if (v === null || toks[i] === 'mil') { out.push(toks[i]); i++; continue; }
      var total = v, ultimo = v, j = i + 1;
      while (j < toks.length) {
        if (toks[j] === 'mil') { total = (total || 1) * 1000; ultimo = 1000; j++; continue; }
        var nx = toks[j] === 'e' && j + 1 < toks.length ? valorPalavra(toks[j + 1]) : null;
        if (nx !== null && !/^\d+$/.test(toks[j + 1]) && nx < casa(ultimo) && !(ultimo >= 10 && ultimo < 20)) {
          total += nx; ultimo = nx; j += 2;
        } else break;
      }
      out.push(String(total));
      i = j;
    }
    return out.join(' ');
  }

  // ---------- fala -> item ----------
  var UNIDADES_QTD = 'unidades?|unids?|unds?|uni|un|u|pacotes?|pct|caixas?|cx|latas?|garrafas?|vidros?|potes?|sacos?|fardos?|bandejas?|duzias?|itens?|item|vezes|x';
  function interpretarFala(texto) {
    var original = String(texto || '').trim();
    // o ditado do iPhone às vezes escreve preço como horário ("12h29", "12:29") ou com ponto ("12.29")
    original = original.replace(/(^|[\s,])(ou|hum|uma?)\s+(unidades?|unid|un)\b/gi, '$1 1 $3');
    var t = extensoParaDigitos(original
        .replace(/(\d{1,4})\s*(?:h|:)\s*(\d{2})(?:\s*min(?:utos?)?)?\b/gi, '$1,$2')
        .replace(/(\d{1,4})\s*h(?:oras?)?\b/gi, '$1,00')
        .replace(/(\d)\.(\d{2})(?!\d)/g, '$1,$2'))
      .replace(/(\d)\s*,\s*(\d)/g, '$1,$2')
      .replace(/(\d)\s+ponto\s+(\d)/g, '$1,$2')
      .replace(/(\d)\s+virgula\s+(\d)/g, '$1,$2')
      .replace(/\s+/g, ' ').trim();
    var preco = null, qtd = null, porPeso = false;
    var removidos = [];
    function tirar(m) { if (m) { removidos.push(m[0]); t = t.replace(m[0], ' '); } }
    var m;

    // 1) quantidade dita com palavra: "quantidade 2", "2 unidades", "duas latas"
    if ((m = t.match(/(?:quantidade|qtd|qtde)\s*(?:de\s*)?(\d+(?:[.,]\d+)?)/))) { qtd = num(m[1]); tirar(m); }
    else if ((m = t.match(new RegExp('(\\d+(?:[.,]\\d+)?)\\s*(?:' + UNIDADES_QTD + ')\\b')))) { qtd = num(m[1]); tirar(m); }

    // 2) preço
    if ((m = t.match(/r\s?\$\s*(\d+(?:[.,]\d{1,2})?)/))) { preco = num(m[1]); tirar(m); }
    // "9 reais e 89 centavos", "9 reais e 89", "9 reais 89", "9 reais"
    else if ((m = t.match(/(\d+)\s*(?:reais|real)(?:\s*(?:e|com)?\s*(\d{1,2})\b(?:\s*centavos?)?)?/))) {
      preco = parseInt(m[1], 10) + (m[2] ? parseInt(m[2], 10) / 100 : 0); tirar(m);
    }
    else if ((m = t.match(/\b(?:preco|valor|custa|custando|por|a)\s+(\d+[.,]\d{1,2})\b/))) { preco = num(m[1]); tirar(m); }
    else if ((m = t.match(/(\d+,\d{1,2})\b(?![\s\S]*\d+,\d{1,2}\b)/))) { preco = num(m[1]); tirar(m); }
    // "9 e 89", "9 e 89 centavos" (nove e oitenta e nove)
    else if ((m = t.match(/(\d+)\s+e\s+(\d{2})\b(?:\s*centavos?)?(?!\s*(?:g|gr|gramas?|kg|quilos?|kilos?|ml|l|litros?)\b)/))) {
      preco = parseInt(m[1], 10) + parseInt(m[2], 10) / 100; tirar(m);
    }
    // "9 89" (nove oitenta e nove)
    else if ((m = t.match(/(\d+)\s+(\d{2})\b(?:\s*centavos?)?(?!\s*(?:g|gr|gramas?|kg|quilos?|kilos?|ml|l|litros?|unidades?|un)\b)(?![.,]\d)/))) {
      preco = parseInt(m[1], 10) + parseInt(m[2], 10) / 100; tirar(m);
    }
    else if ((m = t.match(/(\d{1,2})\s*centavos?/))) { preco = parseInt(m[1], 10) / 100; tirar(m); }
    if (preco !== null && /\b(o|por|cada)\s*(quilo|kilo|kg)\b/.test(t)) {
      porPeso = true; t = t.replace(/\b(o|por|cada)\s*(quilo|kilo|kg)\b/, ' ');
    }

    // 3) peso ou número no começo
    if (qtd !== null) { /* já definida */ }
    // gramas sempre viram quantidade em kg (260g -> 0,260);
    // kg vira quantidade se tiver decimal (1,250 kg), "meio quilo", ou se disse "o quilo"
    else if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramas?)\b/))) { qtd = num(m[1]) / 1000; porPeso = true; tirar(m); }
    else if ((m = t.match(/\bmeio\s*(?:kg|quilos?|kilos?)\b/))) { qtd = 0.5; porPeso = true; tirar(m); }
    else if ((m = t.match(/(\d+)\s*(?:kg|quilos?|kilos?)\s*e\s*meio\b/))) { qtd = parseInt(m[1], 10) + 0.5; porPeso = true; tirar(m); }
    else if ((m = t.match(/(\d+)\s*(?:kg|quilos?|kilos?)\s*e\s*(\d{1,3})\s*(?:g|gramas?)?\b/))) { qtd = parseInt(m[1], 10) + parseInt(m[2], 10) / 1000; porPeso = true; tirar(m); }
    else if ((m = t.match(/(\d+[.,]\d+)\s*(?:kg|quilos?|kilos?)\b/))) { qtd = num(m[1]); porPeso = true; tirar(m); }
    else if (porPeso && (m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|quilos?|kilos?)\b/))) { qtd = num(m[1]); tirar(m); }
    else if ((m = t.match(/^\s*(\d+(?:[.,]\d+)?)\s+(?!(?:kg|g|ml|l|litros?|quilos?|gramas)\b)/))) { qtd = num(m[1]); tirar(m); }

    // nome
    var nome = t
      .replace(/\b(quantidade|qtd|preco|valor|custa|custando|reais|real|centavos?|cada|o quilo|por)\b/g, ' ')
      .replace(/(\d+)\s*(litros?|l)\b/g, '$1L')
      .replace(/(\d+)\s*(quilos?|kilos?|kg)\b/g, '$1kg')
      .replace(/(\d+)\s*(gramas|g)\b/g, '$1g')
      .replace(/(\d+)\s*(ml|mililitros)\b/g, '$1ml')
      .replace(/[,;:!?]+/g, ' ').replace(/\.(?!\d)/g, ' ')
      .replace(/\s+/g, ' ').trim()
      .replace(/^(de|do|da|e|com)\s+/, '').replace(/\s+(de|do|da|e|com|a|o)$/, '').trim();
    // recupera acentos/maiúsculas do original quando possível
    nome = restaurarAcentos(nome, original);
    if (nome) nome = nome.charAt(0).toUpperCase() + nome.slice(1);

    return {
      nome: nome,
      qtd: qtd && qtd > 0 ? qtd : 1,
      preco: preco !== null && !isNaN(preco) ? arred(preco) : null,
      porPeso: porPeso,
      totalItem: qtd && preco !== null ? arred((qtd > 0 ? qtd : 1) * preco) : null,
      completo: !!(nome && preco !== null && !isNaN(preco))
    };
  }
  function restaurarAcentos(nome, original) {
    var palavrasOrig = String(original).split(/\s+/);
    var mapa = {};
    palavrasOrig.forEach(function (w) { var k = semAcento(w.toLowerCase()).replace(/[^\w]/g, ''); if (k) mapa[k] = w.replace(/[^\wÀ-ÿ-]/g, ''); });
    return nome.split(' ').map(function (w) { var o = mapa[w]; return o && semAcento(o.toLowerCase()) === w ? o.toLowerCase() : w; }).join(' ');
  }

  // ---------- cupom fiscal (texto OCR) -> itens ----------
  var UN_CUPOM = 'UNID|UND|UN|KG|KB|K6|KGS|KGS|PC|PCS|PCT|CX|LT|L|G|GR|FD|DZ|BD|GF|SC|M|ML|PT|BJ|FR|EMB|BDJ|CJ|TB|VD|SAC|RL';
  var PALAVRAS_TOTAIS = /(total|subtotal|desconto|desc\.?\s|acrescimo|troco|dinheiro|cartao|credito|debito|pix|pago|pagar|pagamento|forma|tributos|lei\s*12|ibpt|cpf|cnpj|consumidor|nfc|chave|protocolo|serie|emissao|qtd\.?\s*total|itens)/i;
  // entre quantidade e preço unitário precisa haver unidade, "x" ou espaço (evita ler "67,98" como "6" + "7,98")
  var RE_ITEM = new RegExp(
    '(\\d+(?:[.,]\\d{1,3})?)(?:\\s*([A-Za-z]{1,5})\\.?\\s*[xX×*—–=-]?\\s*|\\s*[xX×*—–=-]\\s*|\\s+)(\\d+[.,]\\d{2,3})\\s+[xX×*=]?\\s*(\\d+[.,]\\d{2})\\s*(?:[A-Z]{0,2}\\d{0,2}%?)?\\s*$', 'i');

  // linha sem o valor total (OCR perdeu): "1 UN X 2,49"
  var RE_ITEM_SEM_TOTAL = new RegExp('(\\d+(?:[.,]\\d{1,3})?)\\s*(' + UN_CUPOM + ')\\.?\\s*[xX×*]\\s*(\\d+[.,]\\d{2,3})\\s*$', 'i');

  function normalizarUn(u, q) {
    u = String(u || '').toUpperCase();
    if (/^K/.test(u) || (!u && !Number.isInteger(q))) return 'KG';
    if (!u || /^U/.test(u)) return 'UN';
    return u;
  }
  function difDigitos(a, b) {
    if (a.length !== b.length) return 9;
    var n = 0; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
    return n;
  }
  function consistente(m) {
    var q = num(m[1]), u = num(m[3]), t = num(m[4]);
    return Math.abs(q * u - t) <= 0.02 + t * 0.002;
  }
  // Procura o item na linha. Se qtd × unitário não bater com o total, tenta juntar
  // números que o OCR separou com espaço ("6 7,98" -> "67,98") até achar uma leitura que feche.
  function casarItem(l) {
    var m = l.match(RE_ITEM);
    if (m && consistente(m)) return m;
    var re = /(\d) (?=\d)/g, pos = [], x;
    while ((x = re.exec(l))) pos.push(x.index + 1);
    for (var i = pos.length - 1; i >= 0; i--) {
      var l2 = l.slice(0, pos[i]) + l.slice(pos[i] + 1);
      var m2 = l2.match(RE_ITEM);
      if (m2 && consistente(m2)) return m2;
    }
    // tenta também juntando dois espaços
    for (i = pos.length - 1; i >= 1; i--) for (var j = i - 1; j >= 0; j--) {
      var l3 = l.slice(0, pos[j]) + l.slice(pos[j] + 1, pos[i]) + l.slice(pos[i] + 1);
      var m3 = l3.match(RE_ITEM);
      if (m3 && consistente(m3)) return m3;
    }
    return m;
  }

  var TROCA_NUM = { O: '0', o: '0', D: '0', Q: '0', l: '1', I: '1', i: '1', '|': '1', '!': '1', S: '5', s: '5', B: '8', g: '9', q: '9', Z: '2', z: '2' };
  function limparLinhaOCR(l) {
    // letras lidas no lugar de números, só em "números" com vírgula/ponto: "l2,29" -> "12,29", "O,l22" -> "0,122"
    l = l.split(/(\s+)/).map(function (tk) {
      if (/^[\dOoDQlIi|!SsBgqZz]{1,4}[.,][\dOoDQlIi|!SsBgqZz]{2,3}$/.test(tk) && (/\d/.test(tk) || /^[lI|!O]/.test(tk)))
        return tk.replace(/[OoDQlIi|!SsBgqZz]/g, function (c) { return TROCA_NUM[c]; });
      return tk;
    }).join('');
    // preços grudados: "67,988,29" -> "67,98 8,29"
    l = l.replace(/(\d,\d{2})(?=\d{1,4},\d{2}(?!\d))/g, '$1 ');
    return l
      .replace(/[|\[\]{}"“”'`´]/g, ' ')
      .replace(/(\d)\s*[,.]\s+(\d{2})\b/g, '$1,$2')       // "25, 90" -> "25,90"
      .replace(/(\d)[oO](\d)/g, '$10$2').replace(/(\d)[oO]\b/g, '$10')
      .replace(/\s+/g, ' ').trim();
  }
  function limparDescricao(d) {
    return d
      .replace(/^\s*(?:\d{1,3}|\d{5,})\s+/, '')   // nº do item ou código curto
      .split(' ').filter(function (w) { return (w.match(/\d/g) || []).length < 6; }).join(' ') // código EAN/interno (mesmo com erro de leitura)
      .replace(/^\s*\d{1,4}\s+/, '')
      .replace(/[^\wÀ-ÿ%.,/\- ]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function temLetras(s, n) { return (String(s).match(/[A-Za-zÀ-ÿ]/g) || []).length >= (n || 3); }
  function dinheiroNaLinha(l) {
    var ms = l.match(/-?\s*\d{1,3}(?:\.\d{3})*,\d{2}|-?\s*\d+[.,]\d{2}(?!\d)/g);
    return ms ? ms.map(function (x) { return Math.abs(num(x.replace(/\s/g, ''))); }) : [];
  }

  // ---- leitura tolerante: acha qtd × unitário = total entre os números da linha ----
  function leituras(s, tipo) {
    var v = [], semSep = !/[.,]/.test(s), d = s.replace(/\D/g, '');
    // sem vírgula, o mais provável é que ela tenha se perdido: "1229" -> 12,29 ; "1000" (qtd) -> 1,000
    if (semSep && tipo === 'preco' && d.length >= 3) v.push(parseInt(d, 10) / 100);
    if (semSep && tipo === 'qtd' && d.length === 4) v.push(parseInt(d, 10) / 1000);
    var n0 = num(s); if (n0 > 0) v.push(n0);
    if (!semSep && tipo === 'preco' && /[.,]\d{3}$/.test(s)) v.push(parseInt(d, 10) / 1000);
    return v;
  }
  function acharTrio(l) {
    var toks = [], re = /\d+(?:[.,]\d+)*/g, x;
    while ((x = re.exec(l))) { if (x[0].replace(/\D/g, '').length >= 6) continue; toks.push({ s: x[0], i: x.index }); }
    if (toks.length < 3) return null;
    var ult = toks.slice(-5), t = ult[ult.length - 1], tvs = leituras(t.s, 'preco'), melhor = null;
    for (var b = ult.length - 2; b >= 1; b--) for (var a = b - 1; a >= 0; a--) {
      var entre = l.slice(ult[a].i + ult[a].s.length, ult[b].i);
      if (entre.replace(/\s/g, '').length > 6) continue;
      var qs = leituras(ult[a].s, 'qtd'), us = leituras(ult[b].s, 'preco');
      for (var qi = 0; qi < qs.length; qi++) for (var ui = 0; ui < us.length; ui++) for (var ti = 0; ti < tvs.length; ti++) {
        var q = qs[qi], u = us[ui], tv = tvs[ti];
        var erro = Math.abs(q * u - tv);
        if (q > 0 && q < 1000 && u > 0 && tv > 0 && erro <= 0.011 + tv * 0.0005) {
          // preferir valores de mercado plausíveis e conta mais exata
          var pena = (u > 1500 ? 10 : 0) + (tv > 3000 ? 10 : 0) + (q > 99 ? 5 : 0) + (qi + ui + ti) * 0.1 + erro;
          if (!melhor || pena < melhor.pena) {
            var un = (entre.match(/[A-Za-z]{1,5}/) || [''])[0];
            var m = [l.slice(ult[a].i), String(q), un, String(u), String(tv)];
            m.index = ult[a].i; m.numeros = true;
            melhor = { pena: pena, m: m };
          }
        }
      }
    }
    return melhor ? melhor.m : null;
  }

  // Várias leituras da mesma foto vêm separadas por esta linha
  var MARCA_LEITURA = /^-{3,}\s*\d+ª?\s*leitura\s*-{3,}$/im;
  function interpretarCupom(texto) {
    var partes = String(texto || '').split(MARCA_LEITURA);
    var res = partes.map(interpretarParte);
    var base = res[0], conflitos = [];
    for (var k = 1; k < res.length; k++) {
      var usados = {};
      res[k].itens.forEach(function (b) {
        var achou = -1;
        base.itens.forEach(function (a, i) {
          if (achou < 0 && !usados[i] && Math.abs(a.total - b.total) < 0.005 && Math.abs(a.unit - b.unit) < 0.005) achou = i;
        });
        if (achou >= 0) {
          usados[achou] = true;
          var a = base.itens[achou];
          if ((!temLetras(a.desc, 4) || /^Item \d+$/.test(a.desc)) && temLetras(b.desc, 4)) a.desc = b.desc;
          if (a.conferir && !b.conferir) { a.qtd = b.qtd; a.conferir = false; }
          return;
        }
        // mesmo produto lido com números diferentes nas duas leituras? (mesmo unitário ou nome parecido)
        var rival = -1;
        base.itens.forEach(function (a, i) {
          if (rival >= 0 || usados[i]) return;
          var mesmoUnit = Math.abs(a.unit - b.unit) < 0.005, mesmaQtd = Math.abs(a.qtd - b.qtd) <= Math.max(0.011, a.qtd * 0.05);
          var nomeParecido = Math.max(semelhanca(a.desc, b.desc), semelhanca(b.desc, a.desc)) >= 0.5;
          if ((mesmoUnit && (mesmaQtd || nomeParecido)) || (nomeParecido && mesmaQtd)) rival = i;
        });
        if (rival >= 0) { usados[rival] = true; conflitos.push({ i: rival, b: b }); }
        else base.itens.push(b);
      });
      ['bruto', 'desconto', 'pago', 'acrescimo'].forEach(function (c) { if (base.tot[c] == null) base.tot[c] = res[k].tot[c]; });
    }
    // desempate: fica a leitura que faz a soma dos itens bater com o total da nota
    if (conflitos.length) {
      var alvo = base.tot.bruto != null ? base.tot.bruto : null;
      var soma = function () { return arred(base.itens.reduce(function (s2, it) { return s2 + it.total; }, 0)); };
      conflitos.forEach(function (cf) {
        var a = base.itens[cf.i];
        var trocar;
        if (a.conferir && !cf.b.conferir) trocar = true;
        else if (!a.conferir && cf.b.conferir) trocar = false;
        else if (alvo != null) {
          var antes = Math.abs(soma() - alvo);
          var depois = Math.abs(soma() - a.total + cf.b.total - alvo);
          trocar = depois < antes - 0.004;
        } else trocar = a.conferir && !cf.b.conferir;
        if (trocar) {
          var descBoa = temLetras(a.desc, 4) && a.desc.length >= cf.b.desc.length ? a.desc : cf.b.desc;
          base.itens[cf.i] = Object.assign({}, cf.b, { desc: descBoa });
        }
      });
    }
    // a soma dos itens não bate com o "Valor Total" da nota? Se trocar um único dígito
    // de um único item resolve, esse item foi mal lido (ex.: 13,89 no lugar de 13,99)
    if (base.tot.bruto != null && base.itens.length) {
      var somaIt = arred(base.itens.reduce(function (s2, it) { return s2 + it.total; }, 0));
      var dif = arred(base.tot.bruto - somaIt);
      if (Math.abs(dif) >= 0.01 && Math.abs(dif) < base.tot.bruto * 0.5) {
        var cands = base.itens.filter(function (it) {
          var novo = arred(it.total + dif);
          if (!(novo > 0 && difDigitos(novo.toFixed(2), it.total.toFixed(2)) === 1)) return false;
          // qtd × unitário confirma o total (e qtd ≠ 1): leitura confiável, não mexe
          if (Math.abs(it.qtd - 1) > 0.001 && Math.abs(it.qtd * it.unit - it.total) <= 0.011) return false;
          return true;
        });
        if (cands.length > 1) base.ajuste = { dif: dif, idx: cands.map(function (it) { return base.itens.indexOf(it); }) };
        if (cands.length === 1) {
          var it = cands[0], novoT = arred(it.total + dif);
          var nu = it.qtd > 0 ? novoT / it.qtd : 0;
          if (Math.abs(it.qtd * it.unit - it.total) <= 0.02 && Math.abs(nu * 100 - Math.round(nu * 100)) < 0.01) it.unit = arred(nu);
          it.total = novoT; it.ajustadoPeloTotal = true;
        }
      }
    }
    var c = montarCupom(base.itens, base.tot);
    if (base.ajuste) c.ajuste = base.ajuste;
    c.linhas = [].concat.apply([], res.map(function (r) { return r.linhas; }));
    return c;
  }

  function interpretarParte(texto) {
    var linhas = String(texto || '').split(/\r?\n/).map(limparLinhaOCR).filter(Boolean);
    var itens = [], tot = { bruto: null, desconto: null, pago: null, acrescimo: null };
    var viuTotal = false, pendenteDesc = null, pendenteRaw = '';

    for (var i = 0; i < linhas.length; i++) {
      var l = linhas[i], ln = semAcento(l.toLowerCase());
      var din = dinheiroNaLinha(l);

      // linhas de totais
      if (/(valor\s*a\s*pagar|total\s*a\s*pagar|valor\s*pago|total\s*pago|total\s*liquido)/.test(ln) && din.length) { tot.pago = din[din.length - 1]; viuTotal = true; continue; }
      if (/desc/.test(ln) && din.length && !RE_ITEM.test(l)) {
        var dv = din[din.length - 1];
        if (!viuTotal && itens.length && !/(total|descontos)/.test(ln)) {
          // desconto logo abaixo de um item: pertence a ele
          itens[itens.length - 1].desconto = arred((itens[itens.length - 1].desconto || 0) + dv);
        } else {
          tot.desconto = dv; // resumo de descontos da nota
          viuTotal = viuTotal || itens.length > 0;
        }
        continue;
      }
      if (/acresc/.test(ln) && din.length) { tot.acrescimo = din[din.length - 1]; continue; }
      if (/(sub\s*total|valor\s*total|total\s*r\s*\$|^total\b|total\s*da\s*(nota|compra)|total\s*geral)/.test(ln) && !/itens|tribut|qtd/.test(ln) && din.length) {
        if (!viuTotal || tot.bruto === null) tot.bruto = din[din.length - 1];
        viuTotal = true; continue;
      }
      if (viuTotal) continue;

      var m = casarItem(l);
      if ((!m || !consistente(m)) && !PALAVRAS_TOTAIS.test(ln)) { var mt = acharTrio(l); if (mt) m = mt; }
      if (!m) {
        var m2 = l.match(RE_ITEM_SEM_TOTAL);
        if (m2) { m = [m2[0], m2[1], m2[2], m2[3], String(PC_arredStr(num(m2[1]) * num(m2[3])))]; m.index = m2.index; m.semTotal = true; }
      }
      if (m && !/(troco|dinheiro|cartao|credito|debito|tribut|ibpt)/.test(ln)) {
        var qtd = num(m[1]), unit = num(m[3]), total = num(m[4]);
        var antes = l.slice(0, m.index).replace(/[\s,.;:]+$/, '');
        // layout "DESCRIÇÃO UN QTDE VL.UNIT VL.TOTAL": a unidade vem antes da quantidade
        var unAntes = antes.match(/\s(UNID|UND|UN|KG|K6|KGS|PC|PCT|CX|LT|L|G|GR|FD|DZ|PT|BJ|FR|EMB|BDJ|CJ|TB|VD|SAC|RL|M|ML)\.?$/i);
        if (unAntes) { antes = antes.slice(0, unAntes.index); if (!m[2]) m[2] = unAntes[1]; }
        var desc = limparDescricao(antes);
        var mn = antes.match(/^\s*(\d{1,3})\s/);
        if (!temLetras(desc, 3) && pendenteDesc) { desc = pendenteDesc; mn = pendenteRaw.match(/^\s*(\d{1,3})\s/); }
        var nItem = mn ? parseInt(mn[1], 10) : null;
        // mesma linha lida em duas fotos sobrepostas: ignora repetição
        if (nItem !== null && itens.some(function (x) { return x.n === nItem && Math.abs(x.total - num(m[4])) < 0.005; })) { pendenteDesc = null; continue; }
        // consistência: qtd x unit = total
        if (!(Math.abs(qtd * unit - total) <= 0.02 + total * 0.002) && unit > 0) {
          // quantidade com vírgula perdida: "14" no lugar de "0,14" (mesmos dígitos de total ÷ unitário)
          var qCerta = Math.round(total / unit * 1000) / 1000;
          var dig = function (v) { return String(v).replace(/\D/g, '').replace(/^0+/, '').replace(/0+$/, ''); };
          if (qCerta > 0 && Math.abs(qCerta * unit - total) <= 0.011 && dig(qtd) === dig(qCerta)) qtd = qCerta;
        }
        if (!(Math.abs(qtd * unit - total) <= 0.02 + total * 0.002) && qtd > 0) {
          // unitário com 1 dígito lido errado ("9,69" no lugar de "9,89"): corrige pelo total ÷ qtd
          var u2 = total / qtd;
          if (Math.abs(u2 * 100 - Math.round(u2 * 100)) < 0.01 && difDigitos(u2.toFixed(2), unit.toFixed(2)) <= 1) unit = u2;
          // total com 1 dígito errado: corrige pelo qtd × unitário
          else if (difDigitos(arred(qtd * unit).toFixed(2), total.toFixed(2)) <= 1) total = arred(qtd * unit);
        }
        if (!(Math.abs(qtd * unit - total) <= 0.02 + total * 0.002)) {
          var q2 = unit > 0 ? total / unit : 0;
          if (unit > 0 && Math.abs(q2 - Math.round(q2)) < 0.01 && Math.round(q2) > 0) qtd = Math.round(q2);
          else if (unit > 0 && m[2] && /^k/i.test(m[2])) qtd = Math.round(q2 * 1000) / 1000;
        }
        itens.push({
          linha: l, n: nItem, desc: desc || 'Item ' + (itens.length + 1), qtd: qtd, un: normalizarUn(m[2], qtd),
          unit: arred(unit), total: arred(total), desconto: 0,
          conferir: !!m.semTotal || !(Math.abs(qtd * unit - total) <= 0.02 + total * 0.002)
        });
        pendenteDesc = null;
        continue;
      }
      // possível descrição em linha separada (layout em 2 linhas)
      if (temLetras(l, 3) && !PALAVRAS_TOTAIS.test(ln)) { pendenteDesc = limparDescricao(l); pendenteRaw = l; }
      else pendenteDesc = null;
    }
    return { itens: itens, tot: tot, linhas: linhas };
  }

  function montarCupom(itens, tot) {
    var somaItens = arred(itens.reduce(function (s, it) { return s + (Number(it.total) || 0); }, 0));
    var descItens = arred(itens.reduce(function (s, it) { return s + (Number(it.desconto) || 0); }, 0));
    var bruto = tot.bruto != null ? tot.bruto : somaItens;
    var desconto = tot.desconto;
    if (desconto == null) desconto = descItens || (tot.pago != null && tot.pago < bruto ? arred(bruto - tot.pago) : 0);
    var pago = tot.pago != null ? tot.pago : arred(bruto - desconto + (tot.acrescimo || 0));
    return { itens: itens, bruto: arred(bruto), desconto: arred(desconto), pago: arred(pago), somaItens: somaItens };
  }

  // recalcula totais de um cupom editado à mão
  function recalcularCupom(c, manterTotais) {
    var somaItens = arred(c.itens.reduce(function (s, it) { return s + (Number(it.total) || 0); }, 0));
    c.somaItens = somaItens;
    if (!manterTotais) {
      var descItens = arred(c.itens.reduce(function (s, it) { return s + (Number(it.desconto) || 0); }, 0));
      c.bruto = somaItens;
      c.desconto = Math.max(Number(c.desconto) || 0, descItens);
      c.pago = arred(c.bruto - c.desconto);
    }
    return c;
  }

  // ---------- semelhança de nomes ----------
  var PARADAS = { de: 1, da: 1, do: 1, das: 1, dos: 1, com: 1, e: 1, o: 1, a: 1, em: 1, para: 1, sem: 1, tipo: 1 };
  var SINONIMOS = { refrigerante: 'refri', refrig: 'refri', ref: 'refri', litros: 'l', litro: 'l', lt: 'l', quilo: 'kg', quilos: 'kg', kilo: 'kg', kilos: 'kg', gramas: 'g', gr: 'g', grama: 'g',
    integral: 'int', desnatado: 'desn', semidesnatado: 'semi', extra: 'ext', virgem: 'virg', tradicional: 'trad', pacote: 'pct', unidade: 'un', caixa: 'cx', original: 'orig' };
  function tokens(s) {
    var t = semAcento(String(s || '').toLowerCase())
      .replace(/(\d)[.,](\d)/g, '$1_$2')
      .replace(/(\d+(?:_\d+)?)\s*(litros?|lt|l|kg|quilos?|kilos?|gramas|gr|g|ml)\b/g, function (_, n, u) { return n + (SINONIMOS[u] || u); })
      .replace(/[^a-z0-9_ ]/g, ' ');
    return t.split(/\s+/).filter(function (w) { return w && !PARADAS[w]; }).map(function (w) { return SINONIMOS[w] || w; });
  }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) d[i] = [i];
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function tokParecido(a, b) {
    if (a === b) return 1;
    if (/\d/.test(a) || /\d/.test(b)) return a.replace(/_/g, '') === b.replace(/_/g, '') ? 1 : 0;
    var mn = Math.min(a.length, b.length);
    if (mn >= 3 && (a.indexOf(b) === 0 || b.indexOf(a) === 0)) return 0.9;
    if (mn >= 4 && lev(a, b) <= 1) return 0.85;
    // abreviação por consoantes: "frgo" ~ "frango"
    if (b.length >= 3 && b.length < a.length && b[0] === a[0] && subseq(b, a)) return 0.6;
    if (a.length >= 3 && a.length < b.length && a[0] === b[0] && subseq(a, b)) return 0.6;
    return 0;
  }
  function subseq(c, s) { var k = 0; for (var i = 0; i < s.length && k < c.length; i++) if (s[i] === c[k]) k++; return k === c.length; }
  function semelhanca(nomeLista, descCupom) {
    var a = tokens(nomeLista), b = tokens(descCupom);
    if (!a.length || !b.length) return 0;
    var soma = 0;
    a.forEach(function (ta) {
      var best = 0; b.forEach(function (tb) { best = Math.max(best, tokParecido(ta, tb)); }); soma += best;
    });
    return soma / a.length;
  }

  // ---------- comparação ----------
  // lista: [{id,nome,qtd,preco}] ; cupom: {itens:[{desc,qtd,unit,total,desconto}], bruto, desconto, pago}
  // vinculos: { idLista: indiceCupom | -1 } (manuais)
  // junta linhas do mesmo produto (ex.: passou 2x separado no caixa)
  function agruparCupom(itens) {
    var grupos = [], porChave = {};
    (itens || []).forEach(function (it) {
      var chave = tokens(it.desc).join(' ') + '|' + arred(it.unit);
      var g = porChave[chave];
      if (!g) {
        g = porChave[chave] = { chave: chave, desc: it.desc, un: it.un, unit: arred(it.unit), qtd: 0, total: 0, desconto: 0, linhas: 0, ajustado: !!it.ajustadoPeloTotal };
        grupos.push(g);
      }
      var q = Number(it.qtd) || 0, u = Number(it.unit) || 0, tt = Number(it.total) || 0;
      // se qtd × unitário não fecha com o total, vale o total cobrado
      if (u > 0 && tt > 0 && Math.abs(q * u - tt) > 0.02 + tt * 0.002) q = Math.round(tt / u * 1000) / 1000;
      g.qtd = Math.round((g.qtd + q) * 1000) / 1000;
      g.total = arred(g.total + (Number(it.total) || 0));
      g.desconto = arred(g.desconto + (Number(it.desconto) || 0));
      g.linhas++;
    });
    return grupos;
  }

  function comparar(lista, cupom, vinculos) {
    vinculos = vinculos || {};
    // soma dos itens ≠ total da nota, com mais de um item possível de estar mal lido:
    // desempata pelo item cujo valor corrigido é o preço da prateleira (e o lido não é)
    if (cupom && cupom.ajuste && cupom.itens) {
      var precos = lista.map(function (li) { return arred(Number(li.preco) || 0); });
      var bate = function (v) { return precos.some(function (p) { return Math.abs(p - v) < 0.005; }); };
      var escolhidos = cupom.ajuste.idx.filter(function (i) {
        var it = cupom.itens[i]; if (!it) return false;
        var nt = arred(it.total + cupom.ajuste.dif), nu = it.qtd > 0 ? arred(nt / it.qtd) : 0;
        return bate(nu) && !bate(it.unit);
      });
      if (escolhidos.length === 1) {
        var itens2 = cupom.itens.slice(), i0 = escolhidos[0], it0 = itens2[i0];
        var nt0 = arred(it0.total + cupom.ajuste.dif);
        itens2[i0] = Object.assign({}, it0, { total: nt0, unit: arred(nt0 / (it0.qtd || 1)), ajustadoPeloTotal: true });
        cupom = Object.assign({}, cupom, { itens: itens2 });
      }
    }
    var itensC = agruparCupom(cupom && cupom.itens);
    var usadosC = {}, par = {};
    // vínculos manuais primeiro (por chave do item do cupom; '' = sem correspondente)
    lista.forEach(function (li) {
      if (li.id in vinculos) {
        var ic = -1;
        itensC.forEach(function (g, k) { if (g.chave === vinculos[li.id]) ic = k; });
        if (ic >= 0 && !usadosC[ic]) { par[li.id] = ic; usadosC[ic] = true; }
        else par[li.id] = -1;
      }
    });
    // automático: pares com melhor pontuação primeiro
    var cand = [];
    lista.forEach(function (li) {
      if (li.id in par) return;
      itensC.forEach(function (ic, k) {
        var s = semelhanca(li.nome, ic.desc);
        var pr = Number(li.preco) || 0;
        if (pr > 0 && Math.abs(ic.unit - pr) < 0.005) s += 0.25;
        else if (pr > 0 && Math.abs(ic.unit - pr) / pr < 0.15) s += 0.08;
        if (Math.abs((ic.qtd || 0) - (li.qtd || 0)) < 0.001) s += 0.05;
        if (s >= 0.45) cand.push({ id: li.id, k: k, s: s });
      });
    });
    cand.sort(function (x, y) { return y.s - x.s; });
    cand.forEach(function (c) {
      if (c.id in par || usadosC[c.k]) return;
      par[c.id] = c.k; usadosC[c.k] = true;
    });
    // 2ª passada: o OCR pode estragar o nome, mas os valores costumam sair certos.
    // Liga pelo valor quando preço unitário ou total da prateleira batem com um único item do cupom.
    var pelaValor = {};
    for (var rodada = 0; rodada < 2; rodada++) {
      lista.forEach(function (li) {
        if (li.id in par) return;
        var pr = Number(li.preco) || 0, tot = arred((Number(li.qtd) || 0) * pr);
        var ops = [];
        itensC.forEach(function (ic, k) {
          if (usadosC[k]) return;
          var liq = arred(ic.total - (ic.desconto || 0));
          var pts = 0;
          if (pr > 0 && Math.abs(ic.unit - pr) < 0.005) pts += 2;
          if (tot > 0 && (Math.abs(ic.total - tot) < 0.011 || Math.abs(liq - tot) < 0.011)) pts += 2;
          if (Math.abs((ic.qtd || 0) - (li.qtd || 0)) < 0.001) pts += 1;
          pts += semelhanca(li.nome, ic.desc);
          if (pts >= 2 + (rodada === 0 ? 1 : 0)) ops.push({ k: k, pts: pts });
        });
        ops.sort(function (a, b) { return b.pts - a.pts; });
        if (ops.length === 1 || (ops.length > 1 && ops[0].pts - ops[1].pts >= 1)) {
          par[li.id] = ops[0].k; usadosC[ops[0].k] = true; pelaValor[li.id] = true;
        }
      });
    }

    // 3ª passada: produto que a leitura não separou como item. Procura no texto bruto
    // uma linha com parte do nome e o preço (ou o total) da prateleira.
    var doTexto = {};
    var linhasTxt = (cupom && cupom.linhas) || [];
    if (linhasTxt.length) {
      var usadasTxt = {};
      ((cupom && cupom.itens) || []).forEach(function (it) { if (it.linha) usadasTxt[it.linha] = true; });
      lista.forEach(function (li) {
        if (li.id in par) return;
        var pr = Number(li.preco) || 0, qt = Number(li.qtd) || 0, tot = arred(pr * qt), melhor = null;
        linhasTxt.forEach(function (l, i) {
          if (usadasTxt[l]) return;
          var ln = semAcento(l.toLowerCase());
          if (/(total|troco|pagamento|pago|cartao|dinheiro|cnpj|serie|chave)/.test(ln)) return;
          var sim = semelhanca(li.nome, l);
          if (i > 0) sim = Math.max(sim, semelhanca(li.nome, linhasTxt[i - 1] + ' ' + l) * 0.9);
          var nums = [];
          (l.match(/\d+(?:[.,]\d+)*/g) || []).forEach(function (t) { nums = nums.concat(leituras(t, 'preco')); });
          var temU = pr > 0 && nums.some(function (v) { return Math.abs(v - pr) < 0.005; });
          var temT = tot > 0 && nums.some(function (v) { return Math.abs(v - tot) < 0.011; });
          if (!((sim >= 0.4 && (temU || temT)) || (sim >= 0.25 && temU && temT))) return;
          var pts = sim + (temU ? 1 : 0) + (temT ? 1 : 0);
          if (!melhor || pts > melhor.pts) melhor = { pts: pts, l: l, temU: temU, temT: temT };
        });
        if (!melhor) return;
        usadasTxt[melhor.l] = true;
        var tr = acharTrio(melhor.l), g;
        if (tr) g = { qtd: num(tr[1]), unit: arred(num(tr[3])), total: arred(num(tr[4])) };
        else if (melhor.temU) g = { qtd: qt, unit: pr, total: melhor.temT ? tot : arred(pr * qt) };
        else g = { qtd: qt, unit: arred(tot / (qt || 1)), total: tot };
        var desc = limparDescricao(melhor.l.replace(/\s\d+(?:[.,]\d+)?\s*[A-Za-z]{0,5}\.?\s*[x*—–=-]?\s*\d+[.,]\d{2}[\s\S]*$/, '')) || melhor.l;
        itensC.push({ chave: 'texto|' + melhor.l, desc: desc, un: '', unit: g.unit, qtd: g.qtd, total: g.total, desconto: 0, linhas: 1, doTexto: true });
        var k = itensC.length - 1;
        par[li.id] = k; usadosC[k] = true; doTexto[li.id] = true;
      });
    }

    // 4ª passada: a linha tem o nome mas perdeu os números. Se só falta um produto,
    // o valor dele é o total da nota menos a soma dos outros itens.
    if (linhasTxt.length && cupom && cupom.bruto > 0) {
      var faltam = lista.filter(function (li) {
        if (li.id in par) return false;
        return linhasTxt.some(function (l) { return !usadasTxt[l] && semelhanca(li.nome, l) >= 0.5; });
      });
      var somaC = arred(itensC.reduce(function (s2, g) { return s2 + g.total; }, 0));
      var resto = arred(cupom.bruto - somaC);
      var semPar = lista.filter(function (li) { return !(li.id in par); }).length;
      if (faltam.length === 1 && semPar === 1 && resto > 0) {
        var li = faltam[0], qt = Number(li.qtd) || 1;
        var lnome = linhasTxt.filter(function (l) { return !usadasTxt[l]; }).sort(function (a, b) { return semelhanca(li.nome, b) - semelhanca(li.nome, a); })[0];
        itensC.push({ chave: 'resto|' + lnome, desc: limparDescricao(lnome.replace(/[\d.,\s]+$/, '')) || lnome, un: '', unit: arred(resto / qt), qtd: qt, total: resto, desconto: 0, linhas: 1, doTotal: true });
        var kk = itensC.length - 1; par[li.id] = kk; usadosC[kk] = true; doTexto[li.id] = 'total';
      }
    }

    var totalLista = arred(lista.reduce(function (s, li) { return s + arred((Number(li.qtd) || 0) * (Number(li.preco) || 0)); }, 0));
    var descItens = arred(itensC.reduce(function (s, it) { return s + (Number(it.desconto) || 0); }, 0));
    var descGeralSemItem = arred(Math.max(0, (Number(cupom && cupom.desconto) || 0) - descItens));

    var linhas = [], somaCobradoAMais = 0;
    lista.forEach(function (li) {
      var k = par[li.id];
      if (k === undefined || k < 0) { linhas.push({ lista: li, cupom: null, idxCupom: -1, status: 'ausente' }); return; }
      var ic = itensC[k];
      var precoP = Number(li.preco) || 0, qtdP = Number(li.qtd) || 0;
      var unitC = Number(ic.unit) || 0, qtdC = Number(ic.qtd) || 0;
      var descI = Number(ic.desconto) || 0;
      var liquidoC = arred((Number(ic.total) || 0) - descI);
      var unitEfetivo = qtdC > 0 ? liquidoC / qtdC : unitC;
      var difUnit = arred(unitC - precoP);
      var difUnitEfetivo = arred(unitEfetivo - precoP);
      var r = {
        lista: li, cupom: ic, idxCupom: k, pelaValor: !!pelaValor[li.id], doTexto: doTexto[li.id] || false,
        totalPrateleira: arred(precoP * qtdP), totalCupom: liquidoC,
        difUnit: difUnit, difUnitEfetivo: difUnitEfetivo, unitEfetivo: arred(unitEfetivo),
        difQtd: Math.round((qtdC - qtdP) * 1000) / 1000
      };
      // 2) preço unitário
      if (Math.abs(difUnit) < 0.005) r.unitStatus = 'ok';
      else if (difUnit > 0 && descI > 0 && difUnitEfetivo <= 0.005) r.unitStatus = 'ok-desconto-item';
      else if (difUnit > 0) { r.unitStatus = 'mais-caro'; r.cobradoAMais = arred(Math.max(0, difUnitEfetivo) * qtdC); somaCobradoAMais += r.cobradoAMais; }
      else r.unitStatus = 'mais-barato';
      // 3) quantidade
      r.qtdStatus = Math.abs(r.difQtd) < 0.001 ? 'ok' : (r.difQtd > 0 ? 'a-mais' : 'a-menos');
      r.status = (r.unitStatus === 'mais-caro' || r.qtdStatus !== 'ok') ? 'problema' : 'ok';
      linhas.push(r);
    });

    // desconto geral (sem item identificado) pode compensar preços cheios passados no caixa
    var compensado = somaCobradoAMais > 0 && descGeralSemItem > 0 && descGeralSemItem + 0.02 >= somaCobradoAMais;
    linhas.forEach(function (r) {
      if (r.unitStatus === 'mais-caro' && descGeralSemItem > 0) r.possivelDescontoGeral = true;
      if (r.unitStatus === 'mais-caro' && compensado) { r.unitStatus = 'ok-desconto-geral'; if (r.qtdStatus === 'ok') r.status = 'ok'; }
    });

    var extras = [];
    itensC.forEach(function (ic, k) { if (!usadosC[k]) extras.push({ cupom: ic, idxCupom: k }); });

    // 1) total geral
    var pago = Number(cupom && cupom.pago) || 0;
    var difTotal = arred(pago - totalLista);
    var totalCorrespondentes = arred(linhas.reduce(function (s, r) { return s + (r.cupom ? r.totalPrateleira : 0); }, 0));
    var cupomCorrespondentes = arred(linhas.reduce(function (s, r) { return s + (r.cupom ? r.totalCupom : 0); }, 0)) - descGeralSemItem;
    var totalStatus;
    if (Math.abs(difTotal) <= 0.01) totalStatus = (Number(cupom.desconto) > 0 && (Number(cupom.bruto) || 0) > totalLista + 0.01) ? 'ok-desconto' : 'ok';
    else totalStatus = difTotal > 0 ? 'pagou-mais' : 'pagou-menos';

    return {
      totalLista: totalLista, bruto: arred(Number(cupom.bruto) || 0), desconto: arred(Number(cupom.desconto) || 0), pago: arred(pago),
      difTotal: difTotal, totalStatus: totalStatus, descGeralSemItem: descGeralSemItem,
      totalCorrespondentes: totalCorrespondentes, cupomCorrespondentes: arred(cupomCorrespondentes),
      difCorrespondentes: arred(cupomCorrespondentes - totalCorrespondentes),
      linhas: linhas, extras: extras, grupos: itensC, somaCobradoAMais: arred(somaCobradoAMais), compensadoPorDesconto: compensado
    };
  }

  var api = { num: num, brl: brl, fmtQtd: fmtQtd, fmtPeso: fmtPeso, lerQtd: lerQtd, arred: arred, extensoParaDigitos: extensoParaDigitos, interpretarFala: interpretarFala,
    interpretarCupom: interpretarCupom, recalcularCupom: recalcularCupom, semelhanca: semelhanca, comparar: comparar, agruparCupom: agruparCupom, semAcento: semAcento };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PC = api;
})(this);

/* Preço Certo — interface */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var CHAVE = 'precocerto:v1';

  // ---------- estado ----------
  var estado = carregar();
  function carregar() {
    try {
      var s = JSON.parse(localStorage.getItem(CHAVE));
      if (s && Array.isArray(s.lista)) return Object.assign({ id: novoId(), loja: '', cupom: null, texto: '', vinculos: {} }, s);
    } catch (e) { /* ignora */ }
    return novaCompra('');
  }
  function novaCompra(loja) { return { id: novoId(), loja: loja || '', inicio: new Date().toISOString(), lista: [], cupom: null, texto: '', vinculos: {} }; }
  function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { toast('Não foi possível salvar no aparelho.'); } }
  function novoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function qtdTxt(it) { return it.porPeso ? PC.fmtPeso(it.qtd) : PC.fmtQtd(it.qtd); }
  function precoTxt(it) { return PC.brl(it.preco) + (it.porPeso ? '/kg' : ''); }
  function n(v) { var x = PC.num(v); return isNaN(x) ? 0 : x; }
  function dec(v) { return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  // ---------- abas ----------
  var botoesAba = document.querySelectorAll('nav.abas button');
  function irPara(aba) {
    botoesAba.forEach(function (b) { b.classList.toggle('ativa', b.dataset.aba === aba); });
    document.querySelectorAll('.aba').forEach(function (s) { s.classList.toggle('ativa', s.id === 'tab-' + aba); });
    if (aba === 'resultado') renderResultado(true);
    if (aba === 'historico') { mostrarHistLista(); renderHistorico(); }
    $('barraTotal').hidden = aba !== 'lista';
    window.scrollTo(0, 0);
  }
  botoesAba.forEach(function (b) { b.addEventListener('click', function () { irPara(b.dataset.aba); }); });

  // ---------- toast ----------
  var toastTimer;
  function toast(msg, acao, fn) {
    $('toastTxt').textContent = msg;
    $('toastBtn').textContent = acao || '';
    $('toastBtn').onclick = function () { $('toast').hidden = true; if (fn) fn(); };
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $('toast').hidden = true; }, acao ? 6000 : 3000);
  }

  // ---------- confirmação ----------
  function confirmar(titulo, texto, botao) {
    return new Promise(function (ok) {
      var dlg = $('dlgConfirma');
      $('cfTitulo').textContent = titulo; $('cfTexto').textContent = texto; $('cfOk').textContent = botao || 'Excluir';
      dlg.onclose = function () { ok(dlg.returnValue === 'ok'); };
      dlg.returnValue = ''; dlg.showModal();
    });
  }

  // ---------- lista ----------
  var ultimoAdicionado = null;
  function avisoAdicionado(it) {
    toast('Adicionado: ' + it.nome + ' — ' + qtdTxt(it) + ' × ' + precoTxt(it) + ' = ' + PC.brl(it.qtd * it.preco), 'Desfazer', function () {
      estado.lista = estado.lista.filter(function (x) { return x.id !== it.id; }); salvar(); renderLista();
    });
  }
  function adicionar(item, avisar) {
    var novo = { id: novoId(), nome: item.nome, qtd: item.qtd || 1, preco: PC.arred(item.preco), porPeso: !!item.porPeso };
    estado.lista.unshift(novo); ultimoAdicionado = novo.id;
    salvar(); renderLista();
    if (avisar) avisoAdicionado(novo);
  }
  function renderLista() {
    var ul = $('lista');
    ul.innerHTML = estado.lista.map(function (it) {
      return '<li data-id="' + it.id + '"><div class="nome"><b>' + esc(it.nome) + '</b><span class="sub">' + qtdTxt(it) + ' × ' + precoTxt(it) +
        '</span></div><div class="valor">' + PC.brl(it.qtd * it.preco) + '</div></li>';
    }).join('');
    var total = estado.lista.reduce(function (s, it) { return s + PC.arred(it.qtd * it.preco); }, 0);
    $('totalLista').textContent = PC.brl(total);
    $('totalTopo').textContent = PC.brl(total);
    $('qtdItensTopo').textContent = estado.lista.length + (estado.lista.length === 1 ? ' item · total' : ' itens · total');
    $('nomeLoja').textContent = '🏪 ' + (estado.loja || 'Toque para informar o local');
    $('qtdItens').textContent = estado.lista.length;
    $('listaVazia').hidden = estado.lista.length > 0;
  }
  $('lista').addEventListener('click', function (e) {
    var li = e.target.closest('li'); if (!li) return;
    var it = estado.lista.find(function (x) { return x.id === li.dataset.id; }); if (!it) return;
    $('eNome').value = it.nome; $('eQtd').value = it.porPeso ? PC.fmtPeso(it.qtd).replace(' ', '') : PC.fmtQtd(it.qtd); $('ePreco').value = dec(it.preco);
    var dlg = $('dlgLista');
    dlg.onclose = function () {
      if (dlg.returnValue === 'salvar') {
        var lq = PC.lerQtd($('eQtd').value);
        it.nome = $('eNome').value.trim() || it.nome; it.qtd = lq.qtd; it.porPeso = lq.porPeso; it.preco = PC.arred(n($('ePreco').value));
      } else if (dlg.returnValue === 'apagar') {
        var idx = estado.lista.indexOf(it); estado.lista.splice(idx, 1);
        toast('Apagado: ' + it.nome, 'Desfazer', function () { estado.lista.splice(idx, 0, it); salvar(); renderLista(); });
      }
      salvar(); renderLista();
    };
    dlg.showModal();
  });

  $('formItem').addEventListener('submit', function (e) {
    e.preventDefault();
    var nome = $('fNome').value.trim(), lq = PC.lerQtd($('fQtd').value), preco = n($('fPreco').value);
    if (!nome) { $('fNome').focus(); return; }
    if (!(preco > 0)) { toast('Informe o preço da prateleira.'); $('fPreco').focus(); return; }
    adicionar({ nome: nome, qtd: lq.qtd, preco: preco, porPeso: lq.porPeso }, true);
    $('fNome').value = ''; $('fQtd').value = '1'; $('fPreco').value = '';
  });

  // texto falado ou digitado numa linha
  function processarFrase(texto) {
    var r = PC.interpretarFala(texto);
    if (r.completo) { adicionar(r, true); return true; }
    // incompleto: preenche o formulário para completar
    $('fNome').value = r.nome || ''; $('fQtd').value = r.porPeso ? PC.fmtPeso(r.qtd).replace(' ', '') : PC.fmtQtd(r.qtd);
    $('fPreco').value = r.preco != null ? dec(r.preco) : '';
    toast(r.nome ? 'Não entendi o preço. Complete e toque em Adicionar.' : 'Não entendi o produto. Complete e toque em Adicionar.');
    (r.nome ? $('fPreco') : $('fNome')).focus();
    return false;
  }
  $('btnFrase').addEventListener('click', function () {
    var t = $('fFrase').value.trim(); if (!t) return;
    if (processarFrase(t)) $('fFrase').value = '';
  });
  $('fFrase').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('btnFrase').click(); } });

  // ---------- voz ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var usarLocal = false;
  if (!SR) {
    $('dicaFala').innerHTML = 'Este navegador não reconhece voz direto. Use o <b>microfone do teclado</b> no campo abaixo (“Ou escreva tudo numa linha”).';
    $('btnFalar').disabled = true; $('btnFalar').style.opacity = .4;
  }
  // Chrome recente: reconhecimento no próprio aparelho (funciona sem internet).
  // Verificado só no primeiro toque no microfone.
  var opts = { langs: ['pt-BR'], processLocally: true }, vozVerificada = false;
  function verificarVozLocal() {
    if (vozVerificada || !SR || typeof SR.available !== 'function' || navigator.webdriver) return;
    vozVerificada = true;
    SR.available(opts).then(function (st) {
      if (st === 'available') usarLocal = true;
      else if ((st === 'downloadable' || st === 'downloading') && typeof SR.install === 'function') $('btnVozOffline').hidden = false;
    }).catch(function () {});
  }
  if (SR) {
    $('btnVozOffline').addEventListener('click', function () {
      $('btnVozOffline').textContent = 'Baixando…';
      SR.install(opts).then(function (ok) {
        if (ok) { usarLocal = true; $('btnVozOffline').hidden = true; toast('Voz off-line pronta!'); }
        else { $('btnVozOffline').textContent = 'Tentar baixar de novo'; toast('Não foi possível baixar agora.'); }
      }).catch(function () { $('btnVozOffline').textContent = 'Tentar baixar de novo'; });
    });
  }
  // Reconhecimento de voz.
  // No iPhone o reconhecimento costuma falhar a partir da 2ª vez. Para contornar:
  //  - não dependemos do evento de fim (registramos quando a pessoa para de falar);
  //  - antes de começar, encerramos qualquer escuta anterior e esperamos ela liberar o microfone;
  //  - alternamos entre reaproveitar o mesmo objeto e criar um novo quando uma tentativa não traz nada;
  //  - mostramos na tela o que aconteceu, para diagnóstico.
  var sessao = null, recUnico = null, recAtivo = false, modoNovo = false, falhasSeguidas = 0;
  var MSG_ERRO = {
    'not-allowed': 'Permita o uso do microfone para este app.',
    'service-not-allowed': 'O reconhecimento de voz foi bloqueado. No iPhone: Ajustes › Siri › ative “Ditado”. Ou use “Ditar pelo teclado”.',
    'network': 'Sem internet para reconhecer voz. Use “Ditar pelo teclado”.',
    'no-speech': 'Não ouvi nada. Tente de novo.',
    'audio-capture': 'Não consegui usar o microfone. Feche outros apps que estejam usando o microfone.',
    'language-not-supported': 'Português não disponível no reconhecimento de voz deste aparelho.'
  };
  function diag(txt) { $('vozDiag').hidden = !txt; $('vozDiag').textContent = txt || ''; }
  function novoRec() {
    var r = new SR();
    r.lang = 'pt-BR'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = false;
    if (usarLocal) { try { r.processLocally = true; } catch (e) { /* ignora */ } }
    return r;
  }
  function obterRec() {
    if (modoNovo || !recUnico) recUnico = novoRec();
    return recUnico;
  }
  function liberarMicrofone() {
    // encerra uma escuta anterior que tenha ficado presa e espera o microfone ser liberado
    return new Promise(function (ok) {
      if (!recAtivo || !recUnico) return ok();
      var r = recUnico, feito = false;
      var fim = function () { if (!feito) { feito = true; recAtivo = false; ok(); } };
      r.onend = fim;
      try { r.abort(); } catch (e) { fim(); }
      setTimeout(function () { if (!feito) { recUnico = null; fim(); } }, 600);
    });
  }
  function encerrarSessao(s, erro) {
    if (!s || s.fim) return;
    s.fim = true;
    clearTimeout(s.tSilencio); clearTimeout(s.tLimite); clearTimeout(s.tInicio); clearTimeout(s.tBip);
    try { s.rec.stop(); } catch (e) { /* ignora */ }
    // se o navegador não avisar o fim, força a liberação logo depois
    setTimeout(function () { if (recAtivo && s.rec === recUnico && !sessao) { try { s.rec.abort(); } catch (e) { /* ignora */ } } }, 800);
    if (sessao === s) sessao = null;
    $('btnFalar').classList.remove('gravando');
    var texto = s.texto.trim();
    if (texto) {
      falhasSeguidas = 0; diag('');
      $('ouvindo').hidden = false; $('ouvindo').textContent = '“' + texto + '”';
      ultimoAdicionado = null;
      processarFrase(texto);
      if (IOS) { try { s.rec.abort(); } catch (e) { /* ignora */ } recarregarVoz(null, 1500); }
    } else if (IOS && s.semBip) {
      try { s.rec.abort(); } catch (e) { /* ignora */ }
      mostrarReativar('O microfone não abriu (sem bip).');
    } else if (IOS && (!erro || erro === 'aborted' || erro === 'no-speech')) {
      try { s.rec.abort(); } catch (e) { /* ignora */ }
      mostrarReativar(s.iniciou ? 'O microfone travou.' : 'O microfone não abriu.');
    } else {
      $('ouvindo').hidden = true;
      if (!erro || erro === 'aborted' || erro === 'no-speech') {
        // não veio nada: na próxima tentativa usa a outra estratégia
        falhasSeguidas++; modoNovo = !modoNovo;
      }
      diag('Voz: ' + (s.iniciou ? 'microfone abriu' : 'microfone não abriu') + ', ' + s.nRes + ' resultado(s)' + (erro ? ', erro “' + erro + '”' : '') + '.' +
        (falhasSeguidas >= 2 ? ' Se continuar, use “Ditar pelo teclado”.' : ''));
      if (erro && erro !== 'aborted') toast(MSG_ERRO[erro] || ('Erro no reconhecimento de voz: ' + erro));
      else if (falhasSeguidas >= 2) toast('O reconhecimento de voz não respondeu. Use “Ditar pelo teclado”.', 'Ditar', abrirDitado);
    }
  }
  // iPhone/Safari: o reconhecimento só funciona uma vez por carregamento da página.
  // Depois de cada uso, recarregamos a página guardando o que estava na tela.
  var IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var recarregando = false, vozTravada = false;
  // Microfone travado: em vez de recarregar sozinho, mostra um botão grande para reativar
  function mostrarReativar(msg) {
    vozTravada = true;
    $('ouvindo').hidden = true; diag('');
    $('btnReativar').hidden = false;
    $('btnReativar').scrollIntoView({ block: 'center', behavior: 'smooth' });
    toast(msg + ' Toque em “Reativar microfone”.', 'Reativar', reativarMicrofone);
  }
  function reativarMicrofone() {
    $('btnReativar').disabled = true; $('btnReativar').textContent = 'Reativando…';
    recarregarVoz('Microfone reativado. Toque no 🎤 e fale.', 0);
  }
  $('btnReativar').addEventListener('click', reativarMicrofone);
  function recarregarVoz(msg, atraso) {
    if (recarregando) return;
    recarregando = true;
    setTimeout(function () {
      if (document.querySelector('dialog[open]')) { recarregando = false; return; } // editando: não atrapalha
      try {
        sessionStorage.setItem('pc:voz', JSON.stringify({
          fNome: $('fNome').value, fQtd: $('fQtd').value, fPreco: $('fPreco').value,
          ouvindo: $('ouvindo').hidden ? '' : $('ouvindo').textContent, msg: msg, ultimo: ultimoAdicionado, y: window.scrollY
        }));
      } catch (e) { /* ignora */ }
      location.reload();
    }, atraso);
  }
  function restaurarAposRecarga() {
    var d; try { d = JSON.parse(sessionStorage.getItem('pc:voz')); sessionStorage.removeItem('pc:voz'); } catch (e) { d = null; }
    if (!d) return;
    $('fNome').value = d.fNome || ''; $('fQtd').value = d.fQtd || '1'; $('fPreco').value = d.fPreco || '';
    if (d.ouvindo && d.ouvindo.charAt(0) === '“') { $('ouvindo').hidden = false; $('ouvindo').textContent = d.ouvindo; }
    if (d.y) window.scrollTo(0, d.y);
    var it = d.ultimo && estado.lista.find(function (x) { return x.id === d.ultimo; });
    if (it) avisoAdicionado(it);
    else if (d.msg) toast(d.msg);
    else if (d.fNome || d.fPreco) toast('Complete o produto e toque em Adicionar.');
  }

  $('btnFalar').addEventListener('click', function () {
    if (recarregando) return;
    if (vozTravada) { reativarMicrofone(); return; }   // travado: o próprio microfone também reativa
    if (sessao) { encerrarSessao(sessao); return; }   // 2º toque: termina e registra
    verificarVozLocal();
    var s = sessao = { texto: '', fim: false, iniciou: false, nRes: 0 };
    $('btnFalar').classList.add('gravando'); $('ouvindo').hidden = false; $('ouvindo').textContent = IOS ? 'Aguarde o bip…' : 'Ouvindo…'; diag('');
    liberarMicrofone().then(function () {
      if (s.fim) return;
      var rec;
      try { rec = s.rec = obterRec(); } catch (e) { s.rec = {}; encerrarSessao(s, 'indisponivel'); return; }
      rec.onstart = function () { recAtivo = true; s.iniciou = true; };
      rec.onaudiostart = function () {
        recAtivo = true; s.iniciou = true; s.audio = true;
        try { localStorage.setItem('pc:audiostart', '1'); } catch (e) { /* ignora */ }
        if (!s.nRes && !s.fim) $('ouvindo').textContent = 'Pode falar! 🎤';
      };
      rec.onresult = function (ev) {
        if (s.fim) return;
        s.nRes++;
        var t = '';
        for (var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript + ' ';
        s.texto = t.replace(/\s+/g, ' ').trim();
        $('ouvindo').textContent = '“' + s.texto + '”';
        var ultimoFinal = ev.results.length && ev.results[ev.results.length - 1].isFinal;
        clearTimeout(s.tSilencio);
        s.tSilencio = setTimeout(function () { encerrarSessao(s); }, ultimoFinal ? 300 : 1800);
      };
      rec.onerror = function (ev) { if (ev.error !== 'aborted') encerrarSessao(s, ev.error); };
      rec.onend = function () { recAtivo = false; encerrarSessao(s); };
      s.tLimite = setTimeout(function () { encerrarSessao(s); }, 15000);
      // microfone não abriu em 4 s: desiste desta tentativa
      s.tInicio = setTimeout(function () { if (!s.iniciou && !s.nRes) { recUnico = null; encerrarSessao(s); } }, 4000);
      // iPhone: quando funciona, o microfone abre (bip) em menos de 1 s. Sem bip em 3 s = travou:
      // recarrega na hora, em vez de deixar a pessoa falando para o nada.
      var avisaAudio = false; try { avisaAudio = localStorage.getItem('pc:audiostart') === '1'; } catch (e) { /* ignora */ }
      if (IOS && avisaAudio) s.tBip = setTimeout(function () { if (!s.fim && !s.audio && !s.nRes) { s.semBip = true; encerrarSessao(s); } }, 3000);
      try { rec.start(); recAtivo = true; }
      catch (e) {
        // objeto preso: cria outro, copia os tratadores e tenta mais uma vez
        try {
          var r2 = novoRec();
          ['onstart', 'onaudiostart', 'onresult', 'onerror', 'onend'].forEach(function (k) { r2[k] = rec[k]; });
          recUnico = s.rec = r2; r2.start(); recAtivo = true;
        } catch (e2) { recUnico = null; encerrarSessao(s); toast('Microfone ocupado. Toque de novo.'); }
      }
    });
  });

  // Ditado pelo teclado (microfone do teclado do celular): funciona sempre, inclusive sem internet
  function abrirDitado() {
    var d = document.querySelector('details.digitar'); d.open = true;
    $('fFrase').focus();
    $('fFrase').scrollIntoView({ block: 'center' });
    toast('Toque no 🎤 do teclado, fale o produto e depois toque em “Ler”.');
  }
  $('btnDitar').addEventListener('click', abrirDitado);

  // ---------- cupom: OCR ----------
  var workerPromise = null;
  function simdOk() {
    try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); }
    catch (e) { return false; }
  }
  function obterWorker() {
    if (!workerPromise) {
      var base = new URL('vendor/tesseract/', location.href).href;
      workerPromise = Tesseract.createWorker('por', 1, {
        workerPath: base + 'worker.min.js',
        corePath: base + 'core/' + (simdOk() ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'),
        langPath: base + 'lang',
        gzip: true,
        logger: function (m) {
          if (m.status === 'recognizing text') progresso(m.progress, etapaOCR + Math.round(m.progress * 100) + '%');
          else if (/load|initializ/i.test(m.status)) progresso(0.02, 'Preparando leitor…');
        }
      }).then(function (w) {
        return w.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' }).then(function () { return w; });
      }).catch(function (err) { workerPromise = null; throw err; });
    }
    return workerPromise;
  }
  function progresso(p, txt) {
    $('progresso').hidden = false; $('barra').style.width = Math.round(p * 100) + '%'; if (txt) $('progTexto').textContent = txt;
  }

  // reduz/aumenta a foto, deixa em tons de cinza e com mais contraste
  // Inclinação (radianos) das linhas de texto: testa ângulos de -8° a 8° e escolhe o que
  // deixa as bordas das letras mais concentradas em linhas horizontais.
  function medirInclinacao(img, cw, ch) {
    try {
      var esc = Math.min(1, 600 / Math.max(cw, ch)), w = Math.round(cw * esc), h = Math.round(ch * esc);
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
      var d = x.getImageData(0, 0, w, h).data, pts = [], i, j;
      var g = new Float32Array(w * h);
      for (i = 0; i < w * h; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
      for (j = 0; j < h; j++) for (i = 0; i < w - 1; i++) if (Math.abs(g[j * w + i + 1] - g[j * w + i]) > 35) pts.push(i, j);
      if (pts.length < 400) return 0;
      var melhor = 0, melhorScore = -1, dim = h + w;
      for (var a = -8; a <= 8.001; a += 0.25) {
        var t = Math.tan(a * Math.PI / 180), hist = new Float32Array(dim * 2), sc = 0;
        for (i = 0; i < pts.length; i += 2) hist[Math.round(pts[i + 1] - pts[i] * t) + dim]++;
        for (i = 0; i < hist.length; i++) sc += hist[i] * hist[i];
        if (sc > melhorScore) { melhorScore = sc; melhor = a; }
      }
      return Math.abs(melhor) < 0.5 ? 0 : melhor * Math.PI / 180;
    } catch (e) { return 0; }
  }

  function prepararImagem(arquivo) {
    return new Promise(function (ok, falha) {
      var url = URL.createObjectURL(arquivo), img = new Image();
      img.onload = function () {
        var alvo = 1800, w = img.naturalWidth, h = img.naturalHeight;
        var esc = Math.min(1, Math.max(alvo / Math.min(w, h * 3), 0.25));
        if (Math.max(w, h) * esc > 4000) esc = 4000 / Math.max(w, h);
        var cw = Math.round(w * esc), ch = Math.round(h * esc);
        // endireita a foto: mede a inclinação das linhas de texto e gira
        var ang = medirInclinacao(img, cw, ch);
        var cs = Math.abs(Math.cos(ang)), sn = Math.abs(Math.sin(ang));
        var cw0 = cw, ch0 = ch;
        if (ang) { cw = Math.round(cw0 * cs + ch0 * sn); ch = Math.round(cw0 * sn + ch0 * cs); }
        var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
        var cx = cv.getContext('2d');
        cx.fillStyle = '#fff'; cx.fillRect(0, 0, cw, ch);
        cx.translate(cw / 2, ch / 2); cx.rotate(-ang); cx.drawImage(img, -cw0 / 2, -ch0 / 2, cw0, ch0);
        cx.setTransform(1, 0, 0, 1, 0, 0);
        var d = cx.getImageData(0, 0, cw, ch), px = d.data, hist = new Uint32Array(256), i, g;
        for (i = 0; i < px.length; i += 4) { g = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) | 0; px[i] = g; hist[g]++; }
        // versão simples (2ª leitura): contraste esticado entre os percentis 2% e 98%
        var cv2 = document.createElement('canvas'); cv2.width = cw; cv2.height = ch;
        var cx2 = cv2.getContext('2d'), d2 = cx2.createImageData(cw, ch), p2 = d2.data;
        var tt = cw * ch, ac = 0, lo = 0, hi = 255;
        for (i = 0; i < 256; i++) { ac += hist[i]; if (ac > tt * 0.02) { lo = i; break; } }
        ac = 0; for (i = 255; i >= 0; i--) { ac += hist[i]; if (ac > tt * 0.02) { hi = i; break; } }
        var amp = Math.max(1, hi - lo);
        for (i = 0; i < px.length; i += 4) { g = Math.max(0, Math.min(255, ((px[i] - lo) * 255 / amp) | 0)); p2[i] = p2[i + 1] = p2[i + 2] = g; p2[i + 3] = 255; }
        cx2.putImageData(d2, 0, 0);
        // remove sombras: divide cada ponto pelo brilho médio da vizinhança (fundo local)
        var n = cw * ch, cinza = new Float32Array(n), integ = new Float64Array((cw + 1) * (ch + 1)), x, y;
        for (i = 0; i < n; i++) cinza[i] = px[i * 4];
        for (y = 0; y < ch; y++) {
          var somaLinha = 0;
          for (x = 0; x < cw; x++) {
            somaLinha += cinza[y * cw + x];
            integ[(y + 1) * (cw + 1) + x + 1] = integ[y * (cw + 1) + x + 1] + somaLinha;
          }
        }
        var r = Math.max(8, Math.round(Math.min(cw, ch) / 16));
        for (y = 0; y < ch; y++) {
          var y0 = Math.max(0, y - r), y1 = Math.min(ch, y + r + 1);
          for (x = 0; x < cw; x++) {
            var x0 = Math.max(0, x - r), x1 = Math.min(cw, x + r + 1);
            var soma = integ[y1 * (cw + 1) + x1] - integ[y0 * (cw + 1) + x1] - integ[y1 * (cw + 1) + x0] + integ[y0 * (cw + 1) + x0];
            var media = soma / ((x1 - x0) * (y1 - y0)) + 1;
            g = cinza[y * cw + x] / media;           // ~1 no papel, < 1 nas letras
            g = (g - 0.55) / 0.4;                     // reforça o contraste
            g = Math.max(0, Math.min(255, g * 255)) | 0;
            var k = (y * cw + x) * 4; px[k] = px[k + 1] = px[k + 2] = g;
          }
        }
        cx.putImageData(d, 0, 0);
        URL.revokeObjectURL(url);
        ok({ canvas: cv, canvas2: cv2, miniatura: cv.toDataURL('image/jpeg', 0.4) });
      };
      img.onerror = function () { URL.revokeObjectURL(url); falha(new Error('Imagem inválida')); };
      img.src = url;
    });
  }

  var ocupado = false, etapaOCR = 'Lendo o cupom… ';
  var MARCA = /\n?-{3,}\s*\d+ª?\s*leitura\s*-{3,}\n?/i;
  function lerFotos(arquivos) {
    arquivos = Array.prototype.slice.call(arquivos || []);
    if (!arquivos.length || ocupado) return;
    ocupado = true;
    progresso(0.01, 'Preparando leitor…');
    var textos1 = [], textos2 = [];
    obterWorker().then(function (w) {
      return arquivos.reduce(function (p, arq, i) {
        return p.then(function () {
          var r;
          var nome = arquivos.length > 1 ? 'foto ' + (i + 1) + ' de ' + arquivos.length + ', ' : '';
          return prepararImagem(arq).then(function (rr) {
            r = rr;
            var im = document.createElement('img'); im.src = r.miniatura; $('miniaturas').appendChild(im);
            etapaOCR = 'Lendo (' + nome + '1ª leitura)… ';
            return w.recognize(r.canvas);
          }).then(function (res) {
            textos1.push(res.data.text);
            // 2ª leitura com outro tratamento da imagem: pega linhas que a 1ª perdeu
            etapaOCR = 'Lendo (' + nome + '2ª leitura)… ';
            return w.recognize(r.canvas2);
          }).then(function (res) { textos2.push(res.data.text); });
        });
      }, Promise.resolve());
    }).then(function () {
      var partes = (estado.texto || '').split(MARCA);
      var p1 = (partes[0] || '').trim(), p2 = (partes[1] || '').trim();
      p1 = (p1 ? p1 + '\n' : '') + textos1.join('\n');
      p2 = (p2 ? p2 + '\n' : '') + textos2.join('\n');
      estado.texto = p1 + '\n----- 2ª leitura -----\n' + p2;
      $('textoCupom').value = estado.texto;
      interpretarTexto();
      progresso(1, 'Pronto! Confira os itens abaixo.');
      if (estado.cupom && !estado.cupom.itens.length) toast('Não achei itens na foto. Tente de mais perto, com o cupom reto e bem iluminado.');
    }).catch(function (err) {
      console.error(err);
      $('progTexto').textContent = 'Erro ao ler: ' + (err && err.message || err);
      toast('Não foi possível ler a foto. Abra o app uma vez com internet para baixar o leitor.');
    }).then(function () { ocupado = false; });
  }
  $('inCamera').addEventListener('change', function (e) { lerFotos(e.target.files); e.target.value = ''; });
  $('inGaleria').addEventListener('change', function (e) { lerFotos(e.target.files); e.target.value = ''; });

  function interpretarTexto() {
    estado.texto = $('textoCupom').value;
    estado.cupom = PC.interpretarCupom(estado.texto);
    estado.vinculos = {};
    salvar(); renderCupom();
  }
  $('btnReler').addEventListener('click', function () { interpretarTexto(); toast(estado.cupom.itens.length + ' itens encontrados.'); });
  $('btnExcluirCupom').addEventListener('click', function () {
    confirmar('Excluir cupom?', 'O cupom lido será apagado. A sua lista de produtos continua.', 'Excluir').then(function (sim) {
      if (!sim) return;
      estado.cupom = null; estado.texto = ''; estado.vinculos = {};
      $('textoCupom').value = ''; $('miniaturas').innerHTML = ''; $('progresso').hidden = true;
      salvar(); renderCupom(); toast('Cupom excluído.');
    });
  });

  function renderCupom() {
    var c = estado.cupom;
    $('btnExcluirCupom').disabled = !(c || (estado.texto || '').trim());
    $('cupomDados').hidden = !c;
    if (!c) return;
    $('cBruto').value = dec(c.bruto); $('cDesc').value = dec(c.desconto); $('cPago').value = dec(c.pago);
    $('itensCupom').innerHTML = c.itens.map(function (it, i) {
      return '<li data-i="' + i + '"' + (it.conferir ? ' class="alerta"' : '') + '><div class="nome"><b>' + esc(it.desc) + '</b><span class="sub">' +
        PC.fmtQtd(it.qtd) + ' ' + esc(it.un || '') + ' × ' + PC.brl(it.unit) + (it.desconto ? ' · desconto ' + PC.brl(it.desconto) : '') +
        (it.conferir ? ' · ⚠️ conferir' : '') + '</span></div><div class="valor">' + PC.brl(it.total) + '</div></li>';
    }).join('') || '<li class="vazio">Nenhum item encontrado. Corrija o texto abaixo ou adicione manualmente.</li>';
  }
  ['cBruto', 'cDesc', 'cPago'].forEach(function (id) {
    $(id).addEventListener('change', function () {
      var c = estado.cupom; if (!c) return;
      c.bruto = PC.arred(n($('cBruto').value)); c.desconto = PC.arred(n($('cDesc').value));
      if (id === 'cPago') c.pago = PC.arred(n($('cPago').value));
      else c.pago = PC.arred(c.bruto - c.desconto);
      salvar(); renderCupom();
    });
  });
  function editarItemCupom(i) {
    var c = estado.cupom, novo = i < 0;
    var it = novo ? { desc: '', qtd: 1, un: 'UN', unit: 0, total: 0, desconto: 0 } : c.itens[i];
    $('cdDesc').value = it.desc; $('cdQtd').value = PC.fmtQtd(it.qtd); $('cdUnit').value = dec(it.unit);
    $('cdTotal').value = dec(it.total); $('cdDescItem').value = dec(it.desconto || 0);
    var dlg = $('dlgCupom');
    dlg.onclose = function () {
      if (dlg.returnValue === 'salvar') {
        var q = n($('cdQtd').value) || 1, u = n($('cdUnit').value), t = n($('cdTotal').value);
        if (!t && u) t = q * u;
        if (!u && t) u = t / q;
        Object.assign(it, { desc: $('cdDesc').value.trim() || 'Item', qtd: q, unit: PC.arred(u), total: PC.arred(t), desconto: PC.arred(n($('cdDescItem').value)), conferir: false });
        if (novo) c.itens.push(it);
        PC.recalcularCupom(c);
      } else if (dlg.returnValue === 'apagar' && !novo) {
        c.itens.splice(i, 1); PC.recalcularCupom(c);
      } else return;
      salvar(); renderCupom();
    };
    dlg.showModal();
  }
  $('itensCupom').addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) editarItemCupom(+li.dataset.i); });
  $('btnAddCupom').addEventListener('click', function () {
    if (!estado.cupom) { estado.cupom = { itens: [], bruto: 0, desconto: 0, pago: 0 }; }
    editarItemCupom(-1);
  });
  $('btnComparar').addEventListener('click', function () { irPara('resultado'); });

  // ---------- resultado ----------
  var ultimoResultado = null;
  function selo(cls, txt) { return '<span class="selo s-' + cls + '">' + txt + '</span>'; }
  function renderResultado(conferiu) {
    var el = $('resultado');
    if (!estado.lista.length) { el.innerHTML = '<p class="vazio">Monte sua lista na aba 🛒 Lista primeiro.</p>'; return; }
    if (!estado.cupom || !estado.cupom.itens.length) { el.innerHTML = '<p class="vazio">Leia o cupom fiscal na aba 🧾 Cupom para comparar.</p>'; return; }
    var r = ultimoResultado = PC.comparar(estado.lista, estado.cupom, estado.vinculos);
    el.innerHTML = htmlResultado(r, true);
    guardarNoHistorico(r, conferiu);
  }
  function htmlResultado(r, interativo) {
    var h = '';

    // 1) total geral
    var v;
    if (r.totalStatus === 'ok') v = '<div class="veredito v-ok">✅ O total pago bate com a sua lista.</div>';
    else if (r.totalStatus === 'ok-desconto') v = '<div class="veredito v-ok">✅ O total pago bate com a sua lista.<small>Alguns itens passaram com preço cheio no caixa, mas o desconto de ' + PC.brl(r.desconto) + ' no final da nota compensou.</small></div>';
    else if (r.totalStatus === 'pagou-mais') v = '<div class="veredito v-ruim">⚠️ Você pagou ' + PC.brl(r.difTotal) + ' a mais que o total da lista.</div>';
    else v = '<div class="veredito v-info">ℹ️ Você pagou ' + PC.brl(-r.difTotal) + ' a menos que o total da lista.</div>';
    var temDiferencaDeItens = r.extras.length || r.linhas.some(function (l) { return !l.cupom; });
    if (temDiferencaDeItens && r.totalStatus !== 'ok' && r.totalStatus !== 'ok-desconto') {
      var d = r.difCorrespondentes;
      v += '<div class="veredito ' + (Math.abs(d) <= 0.01 ? 'v-ok' : d > 0 ? 'v-ruim' : 'v-info') + '">' +
        'Considerando só os produtos que estão na lista e no cupom: ' +
        (Math.abs(d) <= 0.01 ? 'os valores batem.' : d > 0 ? PC.brl(d) + ' a mais.' : PC.brl(-d) + ' a menos.') +
        '<small>A lista e o cupom não têm exatamente os mesmos produtos (veja o passo 4).</small></div>';
    }
    h += passo(1, 'Valor total geral', v +
      '<table class="tab-tot">' +
      '<tr><td>Total da sua lista (prateleira)</td><td>' + PC.brl(r.totalLista) + '</td></tr>' +
      '<tr><td>Total dos itens no cupom</td><td>' + PC.brl(r.bruto) + '</td></tr>' +
      '<tr><td>Descontos na nota</td><td>− ' + PC.brl(r.desconto) + '</td></tr>' +
      '<tr class="forte"><td>Valor pago</td><td>' + PC.brl(r.pago) + '</td></tr>' +
      '<tr><td>Diferença (pago − lista)</td><td>' + (r.difTotal > 0 ? '+' : '') + PC.brl(r.difTotal) + '</td></tr></table>');

    // 2) preço unitário
    var peso = function (l) { return l.unitStatus === 'mais-caro' ? 0 : l.qtdStatus !== 'ok' ? 1 : l.unitStatus === 'ok-desconto-geral' ? 2 : 3; };
    var enc = r.linhas.filter(function (l) { return l.cupom; }).sort(function (a, b) { return peso(a) - peso(b); });
    var hu = enc.map(function (l) {
      var s, det = 'Prateleira ' + precoTxt(l.lista) + ' · Caixa ' + PC.brl(l.cupom.unit) + (l.lista.porPeso ? '/kg' : '');
      if (l.unitStatus === 'ok') s = selo('ok', 'Igual');
      else if (l.unitStatus === 'ok-desconto-item') { s = selo('ok', 'OK c/ desconto'); det += '<br>Passou mais caro, mas teve desconto de ' + PC.brl(l.cupom.desconto) + ' no item (sai ' + PC.brl(l.unitEfetivo) + ' cada).'; }
      else if (l.unitStatus === 'ok-desconto-geral') { s = selo('aviso', 'Compensado'); det += '<br>Passou ' + PC.brl(l.difUnit) + ' mais caro, mas o desconto no final da nota cobre a diferença.'; }
      else if (l.unitStatus === 'mais-caro') { s = selo('ruim', '+' + PC.brl(l.difUnitEfetivo) + (l.lista.porPeso ? '/kg' : ' cada')); det += '<br><b>Cobrado ' + PC.brl(l.cobradoAMais) + ' a mais</b>' + (l.possivelDescontoGeral ? ' (o desconto do final da nota não cobre tudo).' : '.'); }
      else { s = selo('info', PC.brl(l.difUnit) + (l.lista.porPeso ? '/kg' : ' cada')); det += '<br>Saiu mais barato no caixa.'; }
      return itemRes(l, s, det);
    }).join('');
    h += passo(2, 'Preço unitário', hu || '<p class="dica">Nenhum produto da lista foi encontrado no cupom.</p>');

    // 3) quantidade
    var hq = enc.map(function (l) {
      var s, det = 'Lista ' + qtdTxt(l.lista) + ' · Cupom ' + qtdTxt({ qtd: l.cupom.qtd, porPeso: l.lista.porPeso }) + (l.cupom.linhas > 1 ? ' (em ' + l.cupom.linhas + ' linhas)' : '');
      if (l.qtdStatus === 'ok') s = selo('ok', 'Igual');
      else if (l.qtdStatus === 'a-mais') { s = selo('ruim', '+' + PC.fmtQtd(l.difQtd) + ' no cupom'); det += '<br><b>Cobrado ' + PC.brl(l.difQtd * l.cupom.unit) + ' por quantidade a mais.</b>'; }
      else { s = selo('aviso', PC.fmtQtd(l.difQtd) + ' no cupom'); det += '<br>Passou menos do que você anotou. Confira se ficou algo para trás.'; }
      return itemRes(l, s, det);
    }).join('');
    h += passo(3, 'Quantidade', hq || '<p class="dica">Nada para comparar.</p>');

    // 4) sem correspondência
    var aus = r.linhas.filter(function (l) { return !l.cupom; });
    var h4 = '';
    if (aus.length) h4 += '<p><b>Da sua lista, não achei no cupom:</b></p>' + aus.map(function (l) {
      return itemRes(l, selo('aviso', 'Não achei'), qtdTxt(l.lista) + ' × ' + precoTxt(l.lista) + ' — talvez não tenha passado, ou o nome no cupom é bem diferente.');
    }).join('');
    if (r.extras.length) h4 += '<p><b>No cupom, mas não na sua lista:</b></p>' + r.extras.map(function (e) {
      var g = r.grupos[e.idxCupom];
      return '<div class="item-res"><div class="cab"><b>' + esc(g.desc) + '</b>' + selo('aviso', PC.brl(g.total)) + '</div><div class="det">' +
        PC.fmtQtd(g.qtd) + ' × ' + PC.brl(g.unit) + ' — confira se você levou este produto.</div></div>';
    }).join('');
    if (h4) h += passo(4, 'Produtos sem par', h4);

    var problemas = r.linhas.filter(function (l) { return l.status === 'problema'; }).length;
    h = (problemas ? '<div class="veredito v-ruim">' + problemas + ' produto(s) com diferença. Leve o cupom ao atendimento.</div>'
      : '<div class="veredito v-ok">Nenhuma diferença de preço ou quantidade nos produtos encontrados.</div>') + h;
    if (!interativo) h = h.replace(/<button class="link"[^>]*data-vinc[^>]*>[^<]*<\/button>/g, '');
    return h;
  }

  // ---------- histórico ----------
  var CHAVE_HIST = 'precocerto:historico';
  function lerHistorico() { try { return JSON.parse(localStorage.getItem(CHAVE_HIST)) || []; } catch (e) { return []; } }
  function gravarHistorico(h) {
    try { localStorage.setItem(CHAVE_HIST, JSON.stringify(h)); }
    catch (e) { toast('Memória cheia: exclua compras antigas do histórico.'); }
  }
  function guardarNoHistorico(r, conferiu) {
    var h = lerHistorico(), i = h.findIndex(function (x) { return x.id === estado.id; });
    var antigo = i >= 0 ? h[i] : null;
    var cupom = Object.assign({}, estado.cupom);
    var reg = {
      id: estado.id, loja: estado.loja || '',
      // data = momento em que tocou em Conferir (atualiza a cada nova conferência)
      data: conferiu || !antigo ? new Date().toISOString() : antigo.data,
      totalLista: r.totalLista, pago: r.pago, difTotal: r.difTotal, totalStatus: r.totalStatus,
      problemas: r.linhas.filter(function (l) { return l.status === 'problema'; }).length,
      nItens: estado.lista.length,
      lista: estado.lista, cupom: cupom, vinculos: estado.vinculos
    };
    if (i >= 0) h.splice(i, 1);
    h.unshift(reg);
    gravarHistorico(h);
  }
  function fmtData(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function seloHist(x) {
    if (x.problemas) return selo('ruim', x.problemas + ' diferença' + (x.problemas > 1 ? 's' : ''));
    if (x.totalStatus === 'pagou-mais') return selo('ruim', 'Pagou ' + PC.brl(x.difTotal) + ' a mais');
    return selo('ok', 'Tudo certo');
  }
  function renderHistorico() {
    var h = lerHistorico();
    $('histVazio').hidden = h.length > 0;
    $('historico').innerHTML = h.map(function (x) {
      return '<li data-hid="' + esc(x.id) + '"><div class="nome"><b>' + esc(x.loja || 'Local não informado') + '</b>' +
        '<span class="data">' + fmtData(x.data) + ' · ' + x.nItens + (x.nItens === 1 ? ' item' : ' itens') + '</span>' +
        '<span class="sub">Lista ' + PC.brl(x.totalLista) + ' · Pago ' + PC.brl(x.pago) + '</span></div>' +
        '<div class="valores">' + seloHist(x) + '</div>' +
        '<button class="lixo" type="button" data-excluir="' + esc(x.id) + '" aria-label="Excluir">🗑️</button></li>';
    }).join('');
  }
  var histAberto = null;
  function mostrarHistLista() { $('histLista').hidden = false; $('histDetalhe').hidden = true; histAberto = null; }
  function abrirHist(id) {
    var x = lerHistorico().find(function (y) { return y.id === id; }); if (!x) return;
    histAberto = id;
    $('histTitulo').textContent = x.loja || 'Local não informado';
    $('histData').textContent = 'Conferido em ' + fmtData(x.data);
    $('histResultado').innerHTML = htmlResultado(PC.comparar(x.lista, x.cupom, x.vinculos), false);
    $('histLista').hidden = true; $('histDetalhe').hidden = false; window.scrollTo(0, 0);
  }
  function excluirHist(id) {
    var x = lerHistorico().find(function (y) { return y.id === id; }); if (!x) return;
    confirmar('Excluir do histórico?', 'A compra de ' + (x.loja || 'local não informado') + ' em ' + fmtData(x.data) + ' será apagada do histórico.', 'Excluir')
      .then(function (sim) {
        if (!sim) return;
        gravarHistorico(lerHistorico().filter(function (y) { return y.id !== id; }));
        mostrarHistLista(); renderHistorico(); toast('Compra excluída do histórico.');
      });
  }
  $('historico').addEventListener('click', function (e) {
    var del = e.target.closest('[data-excluir]');
    if (del) { excluirHist(del.dataset.excluir); return; }
    var li = e.target.closest('li[data-hid]'); if (li) abrirHist(li.dataset.hid);
  });
  $('btnHistVoltar').addEventListener('click', mostrarHistLista);
  $('btnHistExcluir').addEventListener('click', function () { if (histAberto) excluirHist(histAberto); });
  function passo(num, titulo, corpo) {
    return '<div class="passo"><h3><span class="n">' + num + '</span>' + titulo + '</h3><div class="corpo">' + corpo + '</div></div>';
  }
  function itemRes(l, s, det) {
    return '<div class="item-res"><div class="cab"><b>' + esc(l.lista.nome) + '</b>' + s + '</div>' +
      (l.cupom ? '<div class="cupomdesc">no cupom: ' + esc(l.cupom.desc) + (l.cupom.ajustado ? ' · valor corrigido pelo total da nota (a foto saiu com um dígito duvidoso), confira' : '') + (l.doTexto === 'total' ? ' · valor deduzido do total da nota (a linha saiu ilegível), confira' : l.doTexto ? ' · achado no texto do cupom, confira' : l.pelaValor ? ' · ligado pelo valor, confira' : '') + '</div>' : '') +
      '<div class="det">' + det + '</div><button class="link" type="button" data-vinc="' + l.lista.id + '">' +
      (l.cupom ? 'Não é este item?' : 'Escolher no cupom') + '</button></div>';
  }
  $('resultado').addEventListener('click', function (e) {
    var b = e.target.closest('[data-vinc]'); if (!b || !ultimoResultado) return;
    var li = estado.lista.find(function (x) { return x.id === b.dataset.vinc; }); if (!li) return;
    var atual = ultimoResultado.linhas.find(function (l) { return l.lista.id === li.id; });
    $('vNome').textContent = li.nome;
    $('vSelect').innerHTML = '<option value="">— Não está no cupom —</option>' + ultimoResultado.grupos.map(function (g, k) {
      return '<option value="' + esc(g.chave) + '"' + (atual && atual.idxCupom === k ? ' selected' : '') + '>' + esc(g.desc) + ' — ' + PC.fmtQtd(g.qtd) + ' × ' + PC.brl(g.unit) + '</option>';
    }).join('');
    var dlg = $('dlgVinculo');
    dlg.onclose = function () {
      if (dlg.returnValue !== 'salvar') return;
      var chave = $('vSelect').value;
      // libera o item do cupom se outro produto da lista estava ligado a ele
      Object.keys(estado.vinculos).forEach(function (k) { if (chave && estado.vinculos[k] === chave) delete estado.vinculos[k]; });
      ultimoResultado.linhas.forEach(function (l) {
        if (chave && l.lista.id !== li.id && l.idxCupom >= 0 && ultimoResultado.grupos[l.idxCupom].chave === chave) estado.vinculos[l.lista.id] = '';
      });
      estado.vinculos[li.id] = chave;
      salvar(); renderResultado(false);
    };
    dlg.showModal();
  });

  // ---------- nova compra ----------
  function abrirDlgLoja(nova) {
    var dlg = $('dlgNova');
    $('novaTitulo').textContent = nova ? 'Nova compra' : 'Local da compra';
    $('novaOk').textContent = nova ? 'Iniciar' : 'Salvar';
    var temDados = estado.lista.length || estado.cupom;
    var jaNoHist = lerHistorico().some(function (x) { return x.id === estado.id; });
    $('novaAviso').hidden = !(nova && temDados);
    $('novaAviso').textContent = jaNoHist ? 'A compra atual já está salva no Histórico. A lista e o cupom vão ser limpos.'
      : 'Atenção: a compra atual ainda não foi conferida e vai ser apagada. Para guardá-la, cancele e toque em Conferir.';
    $('nLoja').value = nova ? '' : (estado.loja || '');
    dlg.returnValue = '';
    dlg.onclose = function () {
      if (dlg.returnValue !== 'ok') return;
      var loja = $('nLoja').value.trim();
      if (nova) {
        estado = novaCompra(loja);
        $('textoCupom').value = ''; $('miniaturas').innerHTML = ''; $('progresso').hidden = true;
        salvar(); renderLista(); renderCupom(); irPara('lista');
        toast(loja ? 'Nova compra em ' + loja + '.' : 'Nova compra iniciada.');
      } else {
        estado.loja = loja; salvar(); renderLista();
        // atualiza o nome também no histórico
        var h = lerHistorico(), x = h.find(function (y) { return y.id === estado.id; });
        if (x) { x.loja = loja; gravarHistorico(h); }
      }
    };
    dlg.showModal();
    setTimeout(function () { $('nLoja').focus(); }, 50);
  }
  $('btnNova').addEventListener('click', function () { abrirDlgLoja(true); });
  $('btnLoja').addEventListener('click', function () { abrirDlgLoja(false); });
  // Limpar tela: apaga itens, cupom e conferência, mas mantém o nome do estabelecimento
  $('btnLimpar').addEventListener('click', function () {
    var temDados = estado.lista.length || estado.cupom || estado.texto;
    if (!temDados) { toast('A tela já está limpa.'); return; }
    var jaNoHist = lerHistorico().some(function (x) { return x.id === estado.id; });
    confirmar('Limpar a tela?',
      'Os itens e o cupom serão apagados. O nome do estabelecimento será mantido.' +
      (jaNoHist ? ' A compra conferida continua no Histórico.' : ' Esta compra ainda não foi conferida e não ficará no Histórico.'),
      'Limpar').then(function (ok) {
      if (!ok) return;
      estado = novaCompra(estado.loja);
      $('textoCupom').value = ''; $('miniaturas').innerHTML = ''; $('progresso').hidden = true;
      $('fNome').value = ''; $('fQtd').value = '1'; $('fPreco').value = ''; $('fFrase').value = '';
      $('ouvindo').hidden = true; diag('');
      salvar(); renderLista(); renderCupom(); irPara('lista');
      toast('Tela limpa.' + (estado.loja ? ' Continuando em ' + estado.loja + '.' : ''));
    });
  });

  // ---------- tela fixa, sem zoom ----------
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener('touchmove', function (e) { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  var ultimoToque = 0;
  document.addEventListener('touchend', function (e) {
    var agora = Date.now();
    if (agora - ultimoToque < 350 && !e.target.closest('input, textarea, select')) e.preventDefault();
    ultimoToque = agora;
  }, { passive: false });

  // ---------- início ----------
  $('textoCupom').value = estado.texto || '';
  renderLista(); renderCupom();
  restaurarAposRecarga();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      reg.update().catch(function () {});
    }).catch(function (e) { console.warn('SW', e); });
    // quando uma versão nova é instalada, recarrega uma vez para já usá-la
    var tinhaControle = !!navigator.serviceWorker.controller, jaRecarregou = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!tinhaControle || jaRecarregou || sessao || document.querySelector('dialog[open]')) return;
      jaRecarregou = true; location.reload();
    });
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
})();

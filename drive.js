/* Google Drive do app de endereçamento (mesmo projeto Google do Orçamento Solar).
   Pasta principal: eletrica ponte › ALARME DE INCÊNDIO › ENDEREÇAMENTOS (APP)
   Uma subpasta por obra com: obra.json (dados do app), arquivo da central, relatório .txt e PDF.
   Permissão "drive.file": o app só enxerga o que ele criou, a pasta escolhida e os arquivos
   que você abrir pelo seletor do Google (ex.: os arquivos antigos da pasta ASCAEL). */
(function () {
  const CFG = {
    clientId: '819533661527-lqfiq157brgdv6i03jg4h38j9tf9tlk4.apps.googleusercontent.com',
    apiKey: 'AIzaSyCYalgl7be28wp7qdXNSaI6olwPEbBUzYA',
    appId: '819533661527',
    escopo: 'https://www.googleapis.com/auth/drive.file',
    pastaPadrao: '1lZoZe6wHCAxtXzZxUVYI_Ds42jdkFwaY', // ALARME DE INCÊNDIO › ENDEREÇAMENTOS (APP)
    pastaAlarme: '1dwomAJawN9dLSKIPTh1HjjakhcTOzT_b', // ALARME DE INCÊNDIO
    pastaAscael: '134Qn1HXQOXomoGaOIHDcZP4W51jf7A5b', // ALARME DE INCÊNDIO › ASCAEL
    app: 'enderecamento-alarme'
  };
  const API = 'https://www.googleapis.com/drive/v3';
  const UP = 'https://www.googleapis.com/upload/drive/v3';
  const K_TOKEN = 'alarme.drive.token', K_ESTADO = 'alarme.drive.estado';
  const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) || p; } catch (e) { return p; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };

  let estado = ler(K_ESTADO, { ligado: false, pasta: null, pastaNome: '', ultimo: null, email: '' });
  let token = ler(K_TOKEN, null);
  let tokenClient = null, ouvintes = [], status = 'parado', erroMsg = '';
  const tokenValido = () => !!(token && token.exp > Date.now() + 60000);
  const info = () => ({ ligado: estado.ligado, conectado: estado.ligado && tokenValido(), pasta: estado.pasta, pastaNome: estado.pastaNome, ultimo: estado.ultimo, status, erro: erroMsg, email: estado.email });
  const avisar = () => ouvintes.forEach(f => { try { f(info()); } catch (e) { } });
  const salvarEstado = () => { gravar(K_ESTADO, estado); avisar(); };

  const carregar = src => new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = () => erro(new Error('Sem internet para falar com o Google'));
    document.head.appendChild(s);
  });
  async function prepararGIS() {
    if (!window.google || !google.accounts || !google.accounts.oauth2) await carregar('https://accounts.google.com/gsi/client');
    if (!tokenClient) tokenClient = google.accounts.oauth2.initTokenClient({ client_id: CFG.clientId, scope: CFG.escopo, callback: () => { } });
  }
  /* Abre a janelinha do Google. Chamar a partir de um toque. */
  async function pedirToken(prompt) {
    await prepararGIS();
    return new Promise((ok, erro) => {
      tokenClient.callback = r => {
        if (r.error) return erro(new Error(r.error_description || r.error));
        token = { t: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
        gravar(K_TOKEN, token); ok(token);
      };
      tokenClient.error_callback = e => erro(new Error(e && e.type === 'popup_closed' ? 'Janela do Google fechada' : (e && e.message) || 'Login cancelado'));
      tokenClient.requestAccessToken({ prompt: prompt == null ? '' : prompt, login_hint: estado.email || undefined });
    });
  }

  async function api(url, opts = {}) {
    if (!tokenValido()) throw Object.assign(new Error('Login do Google expirou'), { relogar: true });
    const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + token.t, ...(opts.headers || {}) } });
    if (r.status === 401) { token = null; gravar(K_TOKEN, null); throw Object.assign(new Error('Login do Google expirou'), { relogar: true }); }
    if (!r.ok) { let m = r.status + ''; try { const j = await r.json(); m = (j.error && j.error.message) || m; } catch (e) { } throw Object.assign(new Error(m), { status: r.status }); }
    return r;
  }
  const q = s => encodeURIComponent(s);
  async function listar(consulta, campos = 'files(id,name,modifiedTime,appProperties,parents)') {
    let todos = [], pg = '';
    do {
      const r = await (await api(`${API}/files?q=${q(consulta)}&fields=nextPageToken,${campos}&pageSize=1000&spaces=drive${pg ? '&pageToken=' + pg : ''}`)).json();
      todos = todos.concat(r.files || []); pg = r.nextPageToken || '';
    } while (pg);
    return todos;
  }
  const criarPasta = async (nome, pai, props) => (await api(`${API}/files?fields=id,name`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nome, mimeType: 'application/vnd.google-apps.folder', parents: [pai], appProperties: props }) })).json();
  async function enviar({ id, nome, mime, pai, props, conteudo }) {
    const meta = { name: nome, appProperties: props };
    if (!id) { meta.parents = [pai]; meta.mimeType = mime; }
    const f = 'xx' + Math.random().toString(36).slice(2);
    const corpo = new Blob([`--${f}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${f}\r\nContent-Type: ${mime}\r\n\r\n`, conteudo, `\r\n--${f}--`]);
    const url = id ? `${UP}/files/${id}?uploadType=multipart&fields=id,modifiedTime` : `${UP}/files?uploadType=multipart&fields=id,modifiedTime`;
    try {
      return await (await api(url, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + f }, body: corpo })).json();
    } catch (e) {
      if (id && e.status === 404) return enviar({ id: null, nome, mime, pai, props, conteudo });
      throw e;
    }
  }
  const renomear = (id, nome) => api(`${API}/files/${id}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nome }) });
  const lixeira = id => api(`${API}/files/${id}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }).catch(() => { });
  async function temAcesso(id) {
    try { const r = await (await api(`${API}/files/${id}?fields=id,name,trashed`)).json(); return r.trashed ? null : r; } catch (e) { if (e.relogar) throw e; return null; }
  }

  async function picker({ pastas, titulo, pai, multi }) {
    if (!window.gapi) await carregar('https://apis.google.com/js/api.js');
    await new Promise(r => gapi.load('picker', r));
    return new Promise((ok, erro) => {
      const v = pastas
        ? new google.picker.DocsView(google.picker.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes('application/vnd.google-apps.folder').setParent(pai)
        : new google.picker.DocsView(google.picker.ViewId.DOCS).setIncludeFolders(true).setParent(pai);
      const b = new google.picker.PickerBuilder().addView(v).setOAuthToken(token.t).setDeveloperKey(CFG.apiKey).setAppId(CFG.appId).setLocale('pt-BR').setTitle(titulo)
        .setCallback(d => {
          if (d.action === google.picker.Action.PICKED) ok(d.docs.map(x => ({ id: x.id, nome: x.name })));
          else if (d.action === google.picker.Action.CANCEL) ok([]);
        });
      if (multi) b.enableFeature(google.picker.Feature.MULTISELECT_ENABLED);
      b.build().setVisible(true);
    });
  }

  async function conectar() {
    status = 'conectando'; erroMsg = ''; avisar();
    try {
      await pedirToken(estado.ligado ? '' : 'consent');
      try { const u = await (await api(`${API}/about?fields=user(emailAddress)`)).json(); estado.email = u.user.emailAddress; } catch (e) { }
      const cfgs = await listar(`appProperties has { key='app' and value='${CFG.app}' } and appProperties has { key='tipo' and value='config' } and trashed=false`);
      let pasta = null;
      if (cfgs[0] && cfgs[0].appProperties.pasta) pasta = await temAcesso(cfgs[0].appProperties.pasta);
      if (!pasta) pasta = await temAcesso(CFG.pastaPadrao);
      if (!pasta) {
        const p = (await picker({ pastas: true, pai: CFG.pastaAlarme, titulo: 'Selecione a pasta ENDEREÇAMENTOS (APP)' }))[0];
        if (!p) throw new Error('Nenhuma pasta escolhida');
        pasta = (await temAcesso(p.id)) || { id: p.id, name: p.nome };
      }
      if (!cfgs[0]) await enviar({ nome: 'enderecamento-config.json', mime: 'application/json', pai: pasta.id, props: { app: CFG.app, tipo: 'config', pasta: pasta.id }, conteudo: JSON.stringify({ app: CFG.app, pasta: pasta.id, criado: new Date().toISOString() }) });
      estado.ligado = true; estado.pasta = pasta.id; estado.pastaNome = pasta.name || 'ENDEREÇAMENTOS (APP)'; salvarEstado();
      status = 'parado'; avisar(); return true;
    } catch (e) { status = 'erro'; erroMsg = e.message; avisar(); throw e; }
  }
  function desconectar() {
    if (token && window.google && google.accounts && google.accounts.oauth2) try { google.accounts.oauth2.revoke(token.t, () => { }); } catch (e) { }
    token = null; gravar(K_TOKEN, null);
    estado = { ligado: false, pasta: null, pastaNome: '', ultimo: null, email: '' }; salvarEstado();
  }

  /* Abrir arquivos já salvos (ASCAEL ou qualquer outra pasta) pelo seletor do Google */
  async function abrirArquivos() {
    if (!tokenValido()) await pedirToken('');
    const docs = await picker({ pastas: false, multi: true, pai: CFG.pastaAscael, titulo: 'Escolha os arquivos da central ou relatórios .txt' });
    const out = [];
    for (const d of docs) {
      const buf = await (await api(`${API}/files/${d.id}?alt=media`)).arrayBuffer();
      out.push({ nome: d.nome, texto: new TextDecoder('utf-8').decode(buf) });
    }
    return out;
  }

  /* Pasta de cada obra */
  const nomePasta = o => (o.nome || 'OBRA SEM NOME').replace(/[\\/]/g, '-').slice(0, 120);
  async function garantirPasta(o) {
    o.drive = o.drive || {};
    const nome = nomePasta(o);
    if (o.drive.pasta) { const p = await temAcesso(o.drive.pasta); if (p) { if (p.name !== nome) await renomear(p.id, nome); return p.id; } }
    const ach = await listar(`appProperties has { key='obra' and value='${o.id}' } and appProperties has { key='tipo' and value='pasta' } and trashed=false`, 'files(id,name)');
    if (ach[0]) { o.drive.pasta = ach[0].id; if (ach[0].name !== nome) await renomear(ach[0].id, nome); return ach[0].id; }
    const p = await criarPasta(nome, estado.pasta, { app: CFG.app, tipo: 'pasta', obra: o.id });
    o.drive.pasta = p.id; return p.id;
  }
  /* Envia obra.json + arquivo da central + .txt + PDF. gerar(o) devolve {cfg, txt, pdf} */
  async function enviarObra(o, gerar) {
    const pasta = await garantirPasta(o);
    o.drive.arq = o.drive.arq || {};
    const g = await gerar(o), nome = nomePasta(o);
    const props = t => ({ app: CFG.app, tipo: t, obra: o.id });
    const lista = [['cfg', nome, 'application/octet-stream', g.cfg], ['txt', nome + '.txt', 'text/plain', g.txt], ['pdf', nome + '.pdf', 'application/pdf', g.pdf]];
    for (const [t, n, mime, c] of lista) { if (!c) continue; const r = await enviar({ id: o.drive.arq[t], nome: n, mime, pai: pasta, props: props(t), conteudo: c }); o.drive.arq[t] = r.id; }
    const copia = JSON.parse(JSON.stringify(o)); o.drive.enviado = o.atualizado; copia.drive.enviado = o.atualizado;
    const r = await enviar({ id: o.drive.dados, nome: 'obra.json', mime: 'application/json', pai: pasta, props: { ...props('dados'), atualizado: String(o.atualizado) }, conteudo: JSON.stringify(copia) });
    o.drive.dados = r.id; o.drive.enviado = o.atualizado;
  }

  let rodando = null;
  function sincronizar(ctx) { if (!rodando) rodando = _sinc(ctx).finally(() => { rodando = null; }); return rodando; }
  async function _sinc({ obras, excluidos, gerar }) {
    if (!estado.ligado || !tokenValido()) return { pulou: true };
    status = 'sincronizando'; erroMsg = ''; avisar();
    const res = { enviados: 0, baixados: 0, novos: 0, apagados: 0 };
    try {
      for (const id of [...excluidos.lista()]) {
        const ps = await listar(`appProperties has { key='obra' and value='${id}' } and appProperties has { key='tipo' and value='pasta' } and trashed=false`, 'files(id)');
        for (const p of ps) await lixeira(p.id);
        excluidos.remover(id);
      }
      const remotos = await listar(`appProperties has { key='app' and value='${CFG.app}' } and appProperties has { key='tipo' and value='dados' } and trashed=false`);
      const porObra = new Map(remotos.map(f => [f.appProperties.obra, f]));
      const apagadosLa = [];
      for (const o of obras) {
        const r = porObra.get(o.id), rData = r ? Number(r.appProperties.atualizado || 0) : 0;
        if (!r && o.drive && o.drive.dados && o.drive.enviado && o.atualizado <= o.drive.enviado) { apagadosLa.push(o.id); continue; }
        if (r && rData > o.atualizado) {
          const d = await (await api(`${API}/files/${r.id}?alt=media`)).json();
          d.drive = { ...(d.drive || {}), dados: r.id, enviado: d.atualizado, pasta: (r.parents || [])[0] || (d.drive && d.drive.pasta) };
          Object.keys(o).forEach(k => delete o[k]); Object.assign(o, d); res.baixados++;
        } else if (!r || rData < o.atualizado || !o.drive || o.drive.enviado !== o.atualizado) {
          if (r) { o.drive = o.drive || {}; o.drive.dados = r.id; }
          await enviarObra(o, gerar); res.enviados++;
        }
        porObra.delete(o.id);
      }
      for (const id of apagadosLa) { const i = obras.findIndex(x => x.id === id); if (i >= 0) { obras.splice(i, 1); res.apagados++; } }
      for (const [id, r] of porObra) {
        if (excluidos.lista().includes(id)) continue;
        const d = await (await api(`${API}/files/${r.id}?alt=media`)).json();
        d.drive = { ...(d.drive || {}), dados: r.id, enviado: d.atualizado, pasta: (r.parents || [])[0] };
        obras.push(d); res.novos++;
      }
      estado.ultimo = new Date().toISOString(); salvarEstado();
      status = 'parado'; avisar(); return res;
    } catch (e) { status = 'erro'; erroMsg = e.relogar ? 'Entre de novo no Google' : e.message; avisar(); throw e; }
  }

  window.Drive = {
    info, conectar, desconectar, sincronizar, abrirArquivos, tokenValido,
    reconectar: () => pedirToken('').then(() => { status = 'parado'; erroMsg = ''; avisar(); }),
    aoMudarStatus: f => ouvintes.push(f),
    linkPasta: o => o && o.drive && o.drive.pasta ? `https://drive.google.com/drive/folders/${o.drive.pasta}` : (estado.pasta ? `https://drive.google.com/drive/folders/${estado.pasta}` : `https://drive.google.com/drive/folders/${CFG.pastaPadrao}`)
  };
})();

const shadow = (id, mode, html) => { document.getElementById(id).attachShadow({ mode }).innerHTML = html }
shadow('open', 'open', '<span>demo.user@example.com</span>')
shadow('closed', 'closed', '<span>demo.user@example.com</span>')
shadow('masked-in-shadow', 'open', '<span class="name">Dana Example</span>')

const shadow = (id, mode, html) => { document.getElementById(id).attachShadow({ mode }).innerHTML = html }
shadow('open', 'open', '<span>demo.user@example.com</span>')
shadow('closed', 'closed', '<span>demo.user@example.com</span>')
shadow('masked-in-shadow', 'open', '<span class="name">Dana Example</span>')
// A search feature that marks its matches with a highlight of its own.
const range = new Range()
range.selectNodeContents(document.getElementById('found'))
CSS.highlights.clear()
CSS.highlights.set('found', new Highlight(range))
if (location.search === '?selected') getSelection().selectAllChildren(document.body)
document.querySelector('dialog').showModal()
// Loads while the recording runs.
if (location.search === '?later') setTimeout(() => { document.getElementById('later').innerHTML = '<iframe src="/sandboxed"></iframe>' }, 700)
// A frame that can't blur itself, then an ordinary one in the same element.
if (location.search === '?swap') {
  const f = document.createElement('iframe')
  f.src = '/sandboxed'
  document.getElementById('later').append(f)
  setTimeout(() => { f.src = '/framed?public' }, 1200)
}

import { Home } from './Home.jsx'
import { Skills } from './Skills.jsx'
import { Research } from './Research.jsx'
import { Missing } from './Missing.jsx'

/** Each Front Door page's component, by its key in pages.json (and its body's data-page). '404' is the not-found page. */
export const PAGE_COMPONENTS = { home: Home, skills: Skills, research: Research, 404: Missing }

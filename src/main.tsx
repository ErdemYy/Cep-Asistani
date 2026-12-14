import { createRoot } from 'react-dom/client'
import { Companion } from './windows/Companion'
import { Center } from './windows/Center'
import './styles.css'

const desktop=new URLSearchParams(location.search).has('companion')
if(desktop)document.documentElement.classList.add('desktop')
createRoot(document.getElementById('root')!).render(desktop?<Companion/>:<Center/>)

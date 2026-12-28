/**
 * The entry point of the demo: the pretend server first, then Komora's own app, unchanged, and a
 * banner above it.
 */
import { signedOut } from './install' // Must stay first: it replaces fetch before the app starts.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { queryClient } from '@/api/queries'
import '../main'
import { Banner } from './Banner'
import './autophoto' // Puts a sample photo into "Add a thing", for the AI to look at.
import { setBackgroundListener } from './fake-api'

// Neighbours answer during the visit: show their answers without waiting for the next refresh.
setBackgroundListener(() => void queryClient.invalidateQueries())

const holder = document.createElement('div')
holder.id = 'demo-banner'
document.body.prepend(holder)
createRoot(holder).render(
  <StrictMode>
    <Banner signedOut={signedOut} />
  </StrictMode>,
)

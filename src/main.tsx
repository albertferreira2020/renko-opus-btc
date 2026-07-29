import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RenkoProvider } from '@/hooks/useRenkoEngine'
import { TooltipProvider } from '@/components/ui/primitives'
import { Terminal } from '@/pages/Terminal'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 2, refetchOnWindowFocus: false },
  },
})

const root = document.getElementById('root')
if (!root) throw new Error('Elemento #root não encontrado')

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RenkoProvider>
        <TooltipProvider delayDuration={300}>
          <Terminal />
        </TooltipProvider>
      </RenkoProvider>
    </QueryClientProvider>
  </StrictMode>,
)

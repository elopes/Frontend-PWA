import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'diagnostico-fundacao',
    loadComponent: () =>
      import('./features/foundation-check/foundation-check').then((m) => m.FoundationCheck),
  },
  { path: '', pathMatch: 'full', redirectTo: 'diagnostico-fundacao' },
  { path: '**', redirectTo: 'diagnostico-fundacao' },
];

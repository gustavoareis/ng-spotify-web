import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { MainLayoutComponent } from './features/layout/main-layout.component';
import type { CollectionKind } from './features/collection/collection.component';

const collection = () =>
  import('./features/collection/collection.component').then((m) => m.CollectionComponent);

export const routes: Routes = [
  {
    path: 'login',
    title: 'Entrar',
    loadComponent: () => import('./features/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'auth/callback',
    loadComponent: () =>
      import('./core/auth/auth-callback.component').then((m) => m.AuthCallbackComponent),
  },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Início',
        loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'search',
        title: 'Buscar',
        loadComponent: () =>
          import('./features/search/search.component').then((m) => m.SearchComponent),
      },
      {
        path: 'collection',
        title: 'Sua Biblioteca',
        loadComponent: () =>
          import('./features/library/library.component').then((m) => m.LibraryComponent),
      },
      {
        path: 'collection/tracks',
        title: 'Músicas Curtidas',
        data: { kind: 'liked' satisfies CollectionKind },
        loadComponent: collection,
      },
      {
        path: 'album/:id',
        title: 'Álbum',
        data: { kind: 'album' satisfies CollectionKind },
        loadComponent: collection,
      },
      {
        path: 'playlist/:id',
        title: 'Playlist',
        data: { kind: 'playlist' satisfies CollectionKind },
        loadComponent: collection,
      },
      { path: '**', redirectTo: '' },
    ],
  },
];

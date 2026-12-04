import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { MainLayoutComponent } from './features/layout/main-layout.component';
import type { CollectionKind } from './features/collection/collection.component';

const collection = () =>
  import('./features/collection/collection.component').then((m) => m.CollectionComponent);

export const routes: Routes = [
  {
    path: 'login',
    title: 'Log in',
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
        title: 'Home',
        loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'search',
        title: 'Search',
        loadComponent: () =>
          import('./features/search/search.component').then((m) => m.SearchComponent),
      },
      {
        path: 'collection',
        title: 'Your Library',
        loadComponent: () =>
          import('./features/library/library.component').then((m) => m.LibraryComponent),
      },
      {
        path: 'album/:id',
        title: 'Album',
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

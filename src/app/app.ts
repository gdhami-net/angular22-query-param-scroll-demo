import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="site">
      <a routerLink="/default">Default links</a>
      <a routerLink="/opt-out">Links with scroll="manual"</a>
    </header>
    <router-outlet />
  `,
})
export class App {}

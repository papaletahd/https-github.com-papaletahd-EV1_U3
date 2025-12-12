import { Component, signal, inject } from '@angular/core';
import { RouterOutlet, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './servicios/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CommonModule],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App {
  protected readonly title = signal('estudiante');

  private authService = inject(AuthService);
  private router = inject(Router);

  // Observable used by the template to show/hide logout button
  loggedIn$ = this.authService.getLoggedInObservable();

  logout() {
    try {
      this.authService.logout();
      // navigate to login page
      this.router.navigate(['/login-acceso']);
    } catch (e) {
      console.warn('Logout failed', e);
    }
  }
}



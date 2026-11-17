/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Component, inject, OnInit } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router } from '@angular/router';
import { useSnack } from '@core/composables/snack';
import { AppError } from '@core/interceptors/app-error';
import { getURIParam } from '@core/utils/string.utils';
import { url } from '@core/validators/url-validator';
import { AppearanceToggleComponent } from '@shared/components/appearance-toggle.component';
import { PasswordFieldComponent } from '@shared/components/password-field.component';
import { ProgressSpinnerComponent } from '@shared/components/progress-spinner.component';
import { InputFieldComponent } from '@shared/components/text-field.component';
import { LoginFormStore } from './login-form.store';

/**
 * Componente del formulario de login.
 * La gestión de las preferencias se realiza mediante el LoginStore.
 */
@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [
    FormField,
    MatFormFieldModule,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    InputFieldComponent,
    PasswordFieldComponent,
    ProgressSpinnerComponent,
    AppearanceToggleComponent,
  ],
  providers: [LoginFormStore],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent implements OnInit {
  private snack = useSnack();
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  protected readonly store = inject(LoginFormStore);

  protected isConflict = false;
  protected siteUrl = '';

  /**
   * Modelo del formulario.
   */
  protected readonly loginForm = form(this.store.model, (schema) => {
    url(schema.site);
    required(schema.username);
    required(schema.password);
  });

  /**
   * Montaje del componente, verifica la presencia del parámetro y lanza el
   * procedimiento de login mediante token SSO.
   */
  ngOnInit() {
    // Usamos el observable en lugar de snapshot para reaccionar a cambios en caliente
    this.route.queryParams.subscribe((params) => {
      const link = params['link'];
      const token = getURIParam(link, 'token');

      if (token) {
        console.log('Extracted SSO Token:', token);
        // Lanzamos el login
        this.store.loginSso(token).subscribe({
          error: (e: AppError) => {
            this.snack(e.message);

            // Detección de conflictos de sesión (409)
            if (e.status === 409) {
              this.isConflict = true;
              this.siteUrl = this.store.model().site;
            }

            // Cortafuegos: Limpiamos la URL solo si el login falla.
            // Si tiene éxito, SessionStore navegará y la limpiará por defecto.
            this.router.navigate([], {
              relativeTo: this.route,
              queryParams: { link: null },
              queryParamsHandling: 'merge',
              replaceUrl: true,
            });
          },
        });
      }
    });
  }

  protected redirectToLogout(): void {
    window.location.href = `${this.siteUrl}/login/logout.php`;
  }

  /**
   * Inicia el procedimiento de descubrimiento.
   *
   * @param event Evento.
   */
  protected onDiscover(event: Event): void {
    event.preventDefault();
    this.store.discover().subscribe({ error: (e: AppError) => this.snack(e.message) });
  }

  /**
   * Ejecuta el procedimiento de login mediante credenciales (username/password).
   *
   * @param event Evento.
   */
  protected onLogin(event: Event): void {
    event.preventDefault();
    this.store.login().subscribe({ error: (e: AppError) => this.snack(e.message) });
  }

  /**
   * Inicial el procedimiento de login mediante token SSO.
   *
   * @param event Evento.
   */
  protected onSsoLogin(event: Event): void {
    event.preventDefault();
    this.store.startSsoLogin();
  }
}

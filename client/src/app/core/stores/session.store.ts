/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Course } from '@core/models/course';
import { User } from '@core/models/user';
import { AuthService } from '@core/services/auth.service';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { withStorage } from './features/storage.feature';

/**
 * Session state slice containing the authenticated user and selected course.
 */
type SessionState = {
  user: User | null;
  course: Course | null;
};

/**
 * Default unauthenticated session state.
 */
const initialState: SessionState = {
  user: null,
  course: null,
};

/**
 * Root signal store managing active session state (`user` and `course`),
 * session-driven navigation, and synchronous Web Storage persistence.
 */
export const SessionStore = signalStore(
  { providedIn: 'root' },
  withState<SessionState>(initialState),
  withStorage<SessionState>(localStorage, 'session'),
  withComputed(({ user, course }) => ({
    /** Whether a user is currently authenticated in the active session. */
    isAuthenticated: computed(() => user() != null),

    /** Non-null asserted authenticated user for guarded contexts. */
    currentUser: computed(() => user()!),

    /** Non-null asserted selected course for guarded contexts. */
    currentCourse: computed(() => course()!),

    /** Target route path derived from current authentication and course selection state. */
    location: computed(() => (!user() ? '/login' : !course() ? '/course' : '/dashboard')),
  })),
  withMethods((store, router = inject(Router), authService = inject(AuthService)) => ({
    /**
     * Stores the authenticated user, resets any previous course selection,
     * and flushes storage synchronously.
     *
     * @param user Authenticated user profile.
     * @param navigate Whether to immediately navigate to the next session route.
     */
    setUser(user: User, navigate = true): void {
      patchState(store, { user, course: null });
      store.persistStorage();
      if (navigate) {
        void router.navigate(['/course']);
      }
    },

    /**
     * Navigates to the route derived from the current session state.
     */
    navigateToLocation(): void {
      void router.navigate([store.location()]);
    },

    /**
     * Stores the active course, flushes storage synchronously,
     * and navigates to the dashboard view.
     *
     * @param course Selected course.
     */
    setCourse(course: Course): void {
      patchState(store, { course });
      store.persistStorage();
      void router.navigate(['/dashboard']);
    },

    /**
     * Clears the active course selection, flushes storage synchronously,
     * and navigates to the course selection view.
     */
    clearCourse(): void {
      patchState(store, { course: null });
      store.persistStorage();
      void router.navigate(['/course']);
    },

    /**
     * Resets session state to initial defaults without triggering navigation.
     */
    reset(): void {
      patchState(store, initialState);
      store.persistStorage();
    },

    /**
     * Resets session state to initial defaults and navigates to the login view.
     */
    clear(): void {
      patchState(store, initialState);
      store.persistStorage();
      void router.navigate(['/login']);
    },

    /**
     * Terminates the backend session and clears local session state regardless of outcome.
     */
    logout(): void {
      authService.logout().subscribe({
        complete: () => this.clear(),
        error: () => this.clear(),
      });
    },
  })),
);

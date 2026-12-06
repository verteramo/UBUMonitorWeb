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
 * session-driven navigation, and `sessionStorage` persistence.
 */
export const SessionStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ user, course }) => ({
    /** Non-null asserted authenticated user for guarded contexts. */
    currentUser: computed(() => user()!),

    /** Non-null asserted selected course for guarded contexts. */
    currentCourse: computed(() => course()!),

    /** Target route path derived from current authentication and course selection state. */
    location: computed(() => (!user() ? '/login' : !course() ? '/course' : '/dashboard')),
  })),
  withMethods((store, router = inject(Router)) => ({
    /**
     * Stores the authenticated user, resets any previous course selection,
     * and navigates to the course selection view.
     *
     * @param user Authenticated user profile.
     */
    setUser(user: User): void {
      patchState(store, { user, course: null });
      router.navigate(['/course']);
    },

    /**
     * Stores the active course and navigates to the dashboard view.
     *
     * @param course Selected course.
     */
    setCourse(course: Course): void {
      patchState(store, { course });
      router.navigate(['/dashboard']);
    },

    /**
     * Clears the active course selection and navigates to the course selection view.
     */
    clearCourse(): void {
      patchState(store, { course: null });
      router.navigate(['/course']);
    },

    /**
     * Resets session state to initial defaults without triggering navigation.
     */
    reset(): void {
      patchState(store, initialState);
    },

    /**
     * Resets session state to initial defaults and navigates to the login view.
     */
    clear(): void {
      patchState(store, initialState);
      router.navigate(['/login']);
    },
  })),
  withMethods((store, service = inject(AuthService)) => ({
    /**
     * Terminates the backend session and clears local session state regardless of outcome.
     */
    logout(): void {
      service.logout().subscribe({
        complete: () => store.clear(),
        error: () => store.clear(),
      });
    },
  })),
  withStorage(sessionStorage, 'session'),
);

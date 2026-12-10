/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  numberAttribute,
} from '@angular/core';
import { PictureComponent } from './picture.component';

export type AvatarData = {
  picture?: string | null;
  fullName: string;
};

@Component({
  selector: 'app-avatar',
  imports: [PictureComponent],
  styles: `
    :host {
      display: inline-flex;
      line-height: 0;
    }

    .avatar-shadow {
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }
  `,
  template: `
    <app-picture
      [class.avatar-shadow]="!circle()"
      [src]="data().picture"
      [width]="size()"
      [height]="size()"
      [circle]="circle()"
      icon="person"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvatarComponent {
  readonly data = input.required<AvatarData>();
  readonly size = input(32, { transform: numberAttribute });
  readonly circle = input(false, { transform: booleanAttribute });
}

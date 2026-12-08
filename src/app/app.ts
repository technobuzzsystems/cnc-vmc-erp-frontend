import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SystemToastComponent } from './shared/components/system-toast/system-toast.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SystemToastComponent],
  templateUrl: './app.html'
})
export class App {
  protected readonly title = signal('erp-management');
}

import { bootstrapApplication } from '@angular/platform-browser';
import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { withoutFragment } from '@lib/analytics';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// Vercel Web Analytics and Speed Insights. Production builds report to the deployment's /_vercel/
// endpoints; dev builds load Vercel's debug scripts, which only log to the console. Browsers driven
// by automation, like the e2e tests (also when they run against production), aren't visitors, so
// they load neither. Neither records a URL's fragment: after Google sign-in it holds a one-time code.
if (!navigator.webdriver) {
  inject({ beforeSend: withoutFragment });
  injectSpeedInsights({ beforeSend: withoutFragment });
}

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));

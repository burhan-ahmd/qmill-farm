import {Config} from '@remotion/cli/config';
import path from 'path';
// Piggly standalone copy: story baked to 04_semmelweis, Lite tier baked in.
Config.overrideWebpackConfig((c) => ({
  ...c,
  resolve: {...c.resolve, alias: {...(c.resolve?.alias ?? {}),
    '@story': path.resolve(process.cwd(), 'src/videos/04_semmelweis')}},
}));

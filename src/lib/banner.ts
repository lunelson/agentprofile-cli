import cfonts from 'cfonts';
import color from 'picocolors';

export function renderBanner(): void {
  const result = cfonts.render('agentprofile', {
    font: 'tiny',
    colors: ['candy'],
    space: false,
  });
  if (result) {
    console.log(result.string);
  }
}

export function renderInfo(pkg: { name: string; version: string; description?: string }): void {
  const info = `${color.dim(pkg.name)} ${color.cyan(`v${pkg.version}`)}`;
  const desc = pkg.description ? color.dim(` — ${pkg.description}`) : '';
  console.log(`${info}${desc}\n`);
}

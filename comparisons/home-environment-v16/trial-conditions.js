// Runs before the home boots. All overrides live in this throwaway comparison window.
(() => {
  const params = new URLSearchParams(location.search);
  const seed = params.get('seed');
  const number = Number(seed);
  if (seed && Number.isInteger(number) && number >= 0 && number <= 0xffffffff) {
    window.NaotocchiEnvironmentSeed = number;
  }
  window.NaotocchiWildlifeEnabled = params.get('wildlife') !== 'off';
  window.NaotocchiClimate = {};
  if (params.get('sky') === 'clear' && params.get('weather') === 'sunny') window.NaotocchiClimate.sky = {cover:0,bright:1};
  const density = Number(params.get('density'));
  if ([0.55, 1, 1.45].includes(density)) window.NaotocchiClimate.density = density;
  const wind = Number(params.get('wind'));
  if ([0.22, 1, 1.45].includes(wind)) window.NaotocchiClimate.wind = wind;
})();

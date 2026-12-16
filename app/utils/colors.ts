
/**
 * Implementation du hash djb2 pour générer un entier à partir d'une chaîne de caractères.
 * 
 * @param str La chaîne de caractères à hasher.
 * @param mode Le mode de couleur ('dark' ou 'light') pour ajuster selon le thème de luminosité.
 * @returns number
 */
function djb2(str: string) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
  }
  return hash >>> 0;
}

/**
 * Convertit une chaîne de caractères en une couleur RGB basée sur le hash djb2.
 * @param str La chaîne de caractères à convertir en couleur.
 * @param mode Le mode de couleur ('dark' ou 'light') pour ajuster selon le thème de luminosité.
 * @returns string La couleur RGB générée à partir de la chaîne de caractères.
 */
function textToColor(str: string, mode: string): string {
  const hash = djb2(str)
  const channels = [
    (hash >>> 16) & 0xff,
    (hash >>> 8) & 0xff,
    hash & 0xff
  ]

  const base = mode === 'dark' ? 20 : 255
  const colorWeight = mode === 'dark' ? 0.47 : 0.25

  const rgb = channels.map(channel =>
    Math.round(base + (channel - base) * colorWeight)
  )

  return `rgb(${rgb.join(', ')})`
}

export default textToColor
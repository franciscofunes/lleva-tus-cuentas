// Display-only identity: institution/platform is the first field on a
// portfolio position, while name is the product/account field.
const clean = value => typeof value === 'string' ? value.trim() : '';

export const getPortfolioPositionIdentity = (position) => {
  const institution = clean(position?.institution);
  const product = clean(position?.name);
  const primary = institution || product || 'Posición';
  const secondary = institution && product && institution !== product ? product : '';
  return { primary, secondary, label: secondary ? `${primary} · ${secondary}` : primary };
};

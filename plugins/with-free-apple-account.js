const { withEntitlementsPlist } = require('expo/config-plugins');

/**
 * Compte Apple gratuit (« Personal Team ») : Xcode refuse de signer une app
 * qui demande les notifications push distantes (entitlement aps-environment).
 * L'app n'utilise que des rappels programmés sur le téléphone (notifications
 * locales), qui fonctionnent sans cet entitlement : on le retire.
 */
module.exports = function withFreeAppleAccount(config) {
  return withEntitlementsPlist(config, (cfg) => {
    delete cfg.modResults['aps-environment'];
    return cfg;
  });
};

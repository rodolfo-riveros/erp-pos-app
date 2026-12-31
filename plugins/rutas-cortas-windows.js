const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Windows no compila archivos cuya ruta pasa de 260 caracteres, y las librerías nativas generan
 * algunas más largas. Con este límite CMake acorta los nombres por su cuenta. No afecta a Linux ni a EAS.
 */
module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    const ajuste = '-DCMAKE_OBJECT_PATH_MAX=240';
    if (!c.modResults.contents.includes(ajuste)) {
      c.modResults.contents = c.modResults.contents.replace(
        /defaultConfig \{/,
        `defaultConfig {\n        externalNativeBuild { cmake { arguments "${ajuste}" } }`,
      );
    }
    return c;
  });

const { withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins');

/**
 * Windows no compila archivos cuya ruta pasa de 260 caracteres, y las librerías nativas generan
 * algunas más largas. Con este límite CMake acorta los nombres por su cuenta. No afecta a Linux ni a EAS.
 * La app lleva un límite mayor: en la versión final su carpeta es tan larga que con 240 CMake se rinde.
 */
const APP = '-DCMAKE_OBJECT_PATH_MAX=255';
const LIBRERIAS = '-DCMAKE_OBJECT_PATH_MAX=240';

module.exports = (config) =>
  withProjectBuildGradle(
    withAppBuildGradle(config, (c) => {
      if (!c.modResults.contents.includes(APP)) {
        c.modResults.contents = c.modResults.contents.replace(
          /defaultConfig \{/,
          `defaultConfig {\n        externalNativeBuild { cmake { arguments "${APP}" } }`,
        );
      }
      return c;
    }),
    (c) => {
      if (!c.modResults.contents.includes(LIBRERIAS)) {
        c.modResults.contents += `
allprojects {
  plugins.withId('com.android.library') {
    android.defaultConfig.externalNativeBuild.cmake.arguments '${LIBRERIAS}'
  }
}
`;
      }
      return c;
    },
  );

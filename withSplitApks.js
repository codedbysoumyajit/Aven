const { withGradleProperties } = require('@expo/config-plugins');

function setGradleProperty(props, key, value) {
  const existing = props.find((item) => item.type === 'property' && item.key === key);
  if (existing) {
    existing.value = value;
  } else {
    props.push({ type: 'property', key, value });
  }
}

module.exports = function withSplitApks(config) {
  return withGradleProperties(config, (config) => {
    const props = config.modResults;

    // Build arm64-v8a only (covers modern Android phones and cuts native build time ~4x)
    setGradleProperty(props, 'reactNativeArchitectures', 'arm64-v8a');

    // Speed up Gradle builds
    setGradleProperty(props, 'org.gradle.caching', 'true');
    setGradleProperty(props, 'org.gradle.parallel', 'true');
    setGradleProperty(props, 'org.gradle.configureondemand', 'true');
    setGradleProperty(
      props,
      'org.gradle.jvmargs',
      '-Xmx4g -XX:MaxMetaspaceSize=1g -XX:+UseParallelGC'
    );

    return config;
  });
};

import {
  LinkFeature,
  type LinkFeatureServerProps,
} from "@payloadcms/richtext-lexical";

type ServerFeatureArgs = Parameters<
  Extract<ReturnType<typeof LinkFeature>["feature"], (...args: never[]) => unknown>
>[0];

export function RelativeSafeLinkFeature(props?: LinkFeatureServerProps) {
  const provider = LinkFeature(props);
  const sourceFeature = provider.feature;
  const withClientFeature = (feature: { [key: string]: unknown }) => ({
    ...feature,
    ClientFeature: "./payload/lexical/safe-link-feature-client#RelativeSafeLinkFeatureClient",
  });

  return {
    ...provider,
    feature: typeof sourceFeature === "function"
      ? async (args: ServerFeatureArgs) => withClientFeature(await sourceFeature(args))
      : withClientFeature(sourceFeature),
  };
}

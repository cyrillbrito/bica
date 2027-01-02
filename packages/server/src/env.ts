import { compile, obj, opt, str } from '@earendil-works/pi-schema';

const modelId = str({ pattern: '^[^/]+/.+$' });

const schema = compile(
  obj(
    {
      // `provider/modelId` new sessions start with until a default is picked
      // in the app. Unset: the one in default-models.ts. Its key or sign-in comes from Settings → Providers.
      PI_MODEL: opt(modelId),
      // `provider/modelId` of a small, cheap model for quick side jobs: it
      // titles new sessions and drafts commit messages. Unset: titles are the
      // prompt's first words and commit messages are written by hand.
      PI_FAST_MODEL: opt(modelId),
    },
    { open: true },
  ),
);

function parse(input: unknown) {
  const result = schema.validate(input);
  if (!result.ok) {
    const why = result.errors.map((e) => `${e.path}: ${e.message}`);
    throw new Error(`Invalid environment: ${why.join('; ')}`);
  }
  return {
    PI_MODEL: result.value.PI_MODEL,
    PI_FAST_MODEL: result.value.PI_FAST_MODEL,
  };
}

/** The environment, validated once at boot. Bun loads `.env` files into it. */
export const env = parse(process.env);

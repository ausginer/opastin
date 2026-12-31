export type Country = Readonly<{ code: string; name: string; flag: string; currencies: ReadonlyArray<Readonly<{ code: string; name: string; symbol: string }>> }>;
export type Data = { readonly countries: readonly Country[] };

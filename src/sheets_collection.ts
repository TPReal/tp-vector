import {BasicSheetParams, mergeSheetParams, Sheet, SheetParams} from './sheet.ts';

/**
 * Input of a sheets collection. `Leaf` is what each sheet's own params must satisfy: `SheetParams`
 * by default, and just `BasicSheetParams` under params that already specify the pieces.
 */
export interface SheetsCollectionInput<Leaf extends BasicSheetParams = SheetParams> {
  [name: string]: Leaf | SheetsSubcollectionInput<Leaf>;
}

type SheetsSubcollectionInput<Leaf extends BasicSheetParams> =
  | readonly [SheetsCollectionInput<Leaf>]
  | readonly [BasicSheetParams | undefined, SheetsCollectionInput<Leaf>]
  | readonly [SheetParams, SheetsCollectionInput<BasicSheetParams>];

type AnySheetsCollectionInput = SheetsCollectionInput<BasicSheetParams>;

type SheetsCollectionCreateParams =
  readonly [AnySheetsCollectionInput] | readonly [BasicSheetParams | undefined, AnySheetsCollectionInput];

function getCreateParams(params: SheetsCollectionCreateParams): readonly [BasicSheetParams | undefined, AnySheetsCollectionInput] {
  return params.length === 1 ? [undefined, params[0]] : params;
}

export type SheetsCollection<T extends AnySheetsCollectionInput> = {
  readonly [name in keyof T]:
  T[name] extends readonly [unknown, infer I extends AnySheetsCollectionInput] ? SheetsCollection<I> :
  T[name] extends readonly [infer I extends AnySheetsCollectionInput] ? SheetsCollection<I> :
  Sheet;
} & readonly Sheet[];

export function sheetsCollection<T extends AnySheetsCollectionInput>(basicParams: SheetParams, input: T): SheetsCollection<T>;
export function sheetsCollection<T extends SheetsCollectionInput>(basicParams: BasicSheetParams | undefined, input: T): SheetsCollection<T>;
export function sheetsCollection<T extends SheetsCollectionInput>(input: T): SheetsCollection<T>;
export function sheetsCollection(...params: SheetsCollectionCreateParams) {
  return createSheetsCollection(...getCreateParams(params));
}

function createSheetsCollection(basicParams: BasicSheetParams | undefined, input: AnySheetsCollectionInput) {
  // deno-lint-ignore no-explicit-any
  const result: any = [];
  for (const [name, value] of Object.entries(input)) {
    const nameParams: BasicSheetParams | undefined = name.startsWith("_") ? undefined : {
      options: {
        name: [basicParams?.options?.name, name].filter(Boolean).join(" "),
        fileName: basicParams?.options?.fileName ? basicParams.options.fileName + " " + name : undefined,
      }
    };
    if (Array.isArray(value)) {
      const [basicParams2, input2] = getCreateParams(value);
      const collection = createSheetsCollection(mergeSheetParams([basicParams, nameParams], basicParams2), input2);
      result.push(...collection);
      result[name] = collection;
    } else {
      // The overloads guarantee that the pieces are specified at some level.
      const sheet = Sheet.create(mergeSheetParams([basicParams, nameParams], value) as SheetParams);
      result.push(sheet);
      result[name] = sheet;
    }
  }
  return result;
}

export function sheetsCollectionParam<P, Leaf extends BasicSheetParams = SheetParams>(
  paramValues: readonly P[],
  func: (p: P) => SheetsCollectionInput<Leaf>[string],
  paramName?: string | ((p: P) => string),
): SheetsCollectionInput<Leaf> {
  const result: SheetsCollectionInput<Leaf> = {};
  for (const p of paramValues)
    result[typeof paramName === "function" ? paramName(p) : `${paramName || "p"}=${p}`] = func(p);
  return result;
}

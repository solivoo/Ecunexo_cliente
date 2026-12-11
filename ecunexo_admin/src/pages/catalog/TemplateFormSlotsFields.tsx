import type { ChangeEvent } from 'react'
import { NumberBox, TextArea, TextBox } from 'glubox'
import type { DimensionLookup, TemplateFormSlot } from '@/lib/catalogArchetype'
import type { CustomAttributeRow } from '@/pages/catalog/ItemCustomAttributesEditor'
import type { TenantMediaAssetDto } from '@/types/catalogApi'
import { ArchetypeModelFields } from '@/pages/catalog/ArchetypeModelFields'
import { CatalogPricingMarginBar } from '@/pages/catalog/CatalogPricingMarginBar'

export type TemplateNativeValues = {
  name: string
  sku: string
  barcode: string
  weightKg: string
  description: string
  costPrice: string
  basePrice: string
}

export type TemplateNativeHandlers = {
  onNameChange: (value: string) => void
  onSkuChange: (value: string) => void
  onBarcodeChange: (value: string) => void
  onWeightKgChange: (value: string) => void
  onDescriptionChange: (value: string) => void
  onCostPriceChange: (value: string) => void
  onBasePriceChange: (value: string) => void
}

type TemplateFormSlotsFieldsProps = {
  slots: readonly TemplateFormSlot[]
  nativeValues: TemplateNativeValues
  nativeHandlers: TemplateNativeHandlers
  attributeValues: readonly CustomAttributeRow[]
  onAttributeChange: (key: string, value: string) => void
  dimensionValuesMap: Map<string, DimensionLookup>
  existingSkus?: ReadonlySet<string>
  skuRequired?: boolean
  disabled?: boolean
  tenantId?: string | null
  onUploadMedia?: (file: File) => Promise<TenantMediaAssetDto>
  onMediaError?: (message: string) => void
  onColorPaletteUpdated?: () => void | Promise<void>
  searchTags?: readonly string[]
  onChangeSearchTags?: (tags: string[]) => void
  suggestedSearchTags?: readonly string[]
}

type SlotRun =
  | { type: 'native'; slot: Extract<TemplateFormSlot, { kind: 'native' }> }
  | { type: 'attributes'; fields: Extract<TemplateFormSlot, { kind: 'attribute' }>['field'][] }

function collapseSlotRuns(slots: readonly TemplateFormSlot[]): SlotRun[] {
  const runs: SlotRun[] = []
  for (const slot of slots) {
    if (slot.kind === 'native') {
      runs.push({ type: 'native', slot })
      continue
    }
    const last = runs[runs.length - 1]
    if (last?.type === 'attributes') last.fields.push(slot.field)
    else runs.push({ type: 'attributes', fields: [slot.field] })
  }
  return runs
}

function renderNativeField(
  slot: Extract<TemplateFormSlot, { kind: 'native' }>,
  values: TemplateNativeValues,
  handlers: TemplateNativeHandlers,
  disabled: boolean,
  existingSkus: ReadonlySet<string> | undefined,
  skuRequired: boolean
) {
  const id = `tpl-native-${slot.fieldId}-${slot.levelIndex}`
  switch (slot.fieldId) {
    case 'sys-base-name':
      return (
        <div key={id} className="ecu-companies-form__field">
          <TextBox
            id={id}
            label={slot.label}
            labelPosition="outlined"
            variant="outline"
            value={values.name}
            onChange={(e: ChangeEvent<HTMLInputElement>) => handlers.onNameChange(e.target.value)}
            placeholder="Escriba aquí..."
            required
            disabled={disabled}
            fullWidth
          />
        </div>
      )
    case 'sys-base-sku': {
      const clean = values.sku.trim().toUpperCase()
      const dup = Boolean(clean && existingSkus?.has(clean))
      return (
        <div key={id} className="ecu-companies-form__field">
          <TextBox
            id={id}
            label={slot.label}
            labelPosition="outlined"
            variant="outline"
            value={values.sku}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              handlers.onSkuChange(e.target.value.toUpperCase())
            }
            placeholder="Escriba aquí..."
            error={dup}
            errorMessage={dup ? 'Este SKU ya existe en el catálogo' : undefined}
            required={skuRequired}
            disabled={disabled}
            fullWidth
          />
        </div>
      )
    }
    case 'sys-base-barcode':
      return (
        <div key={id} className="ecu-companies-form__field">
          <TextBox
            id={id}
            label={slot.label}
            labelPosition="outlined"
            variant="outline"
            value={values.barcode}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              handlers.onBarcodeChange(e.target.value.toUpperCase())
            }
            placeholder="EAN / UPC"
            disabled={disabled}
            fullWidth
          />
        </div>
      )
    case 'sys-base-weight':
      return (
        <div key={id} className="ecu-companies-form__field">
          <NumberBox
            id={id}
            label={slot.label.includes('kg') ? slot.label : `${slot.label} (kg)`}
            labelPosition="outlined"
            variant="outline"
            min={0}
            step={0.01}
            placeholder="0.00"
            value={values.weightKg !== '' ? Number(values.weightKg) : undefined}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              handlers.onWeightKgChange(e.target.value)
            }
            disabled={disabled}
            fullWidth
          />
        </div>
      )
    case 'sys-base-description':
      return (
        <div key={id} className="ecu-companies-form__field ecu-companies-form__field--wide">
          <TextArea
            id={id}
            label={slot.label}
            labelPosition="outlined"
            variant="outline"
            value={values.description}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
              handlers.onDescriptionChange(e.target.value)
            }
            placeholder="Escriba aquí..."
            disabled={disabled}
            fullWidth
          />
        </div>
      )
    case 'sys-base-cost':
      return (
        <div key={id} className="ecu-companies-form__field">
          <NumberBox
            id={id}
            label={slot.label}
            labelPosition="outlined"
            variant="outline"
            min={0}
            step={0.01}
            placeholder="0.00"
            value={values.costPrice !== '' ? Number(values.costPrice) : undefined}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              handlers.onCostPriceChange(e.target.value)
            }
            disabled={disabled}
            fullWidth
          />
        </div>
      )
    case 'sys-base-price':
      return (
        <div key={id} className="ecu-companies-form__field">
          <NumberBox
            id={id}
            label={slot.label}
            labelPosition="outlined"
            variant="outline"
            min={0}
            step={0.01}
            placeholder="0.00"
            value={values.basePrice !== '' ? Number(values.basePrice) : undefined}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              handlers.onBasePriceChange(e.target.value)
            }
            disabled={disabled}
            fullWidth
          />
        </div>
      )
    default:
      return null
  }
}

/**
 * Renderiza slots de plantilla en orden: nativos a columnas + atributos dinámicos.
 */
export function TemplateFormSlotsFields({
  slots,
  nativeValues,
  nativeHandlers,
  attributeValues,
  onAttributeChange,
  dimensionValuesMap,
  existingSkus,
  skuRequired = false,
  disabled = false,
  tenantId = null,
  onUploadMedia,
  onMediaError,
  onColorPaletteUpdated,
  searchTags,
  onChangeSearchTags,
  suggestedSearchTags = [],
}: TemplateFormSlotsFieldsProps) {
  if (slots.length === 0) return null

  const runs = collapseSlotRuns(slots)
  const hasCost = slots.some((s) => s.kind === 'native' && s.fieldId === 'sys-base-cost')
  const hasPrice = slots.some((s) => s.kind === 'native' && s.fieldId === 'sys-base-price')

  return (
    <div className="ecu-companies-form__grid ecu-companies-form__grid--dynamic">
      {runs.map((run, idx) => {
        if (run.type === 'native') {
          return renderNativeField(
            run.slot,
            nativeValues,
            nativeHandlers,
            disabled,
            existingSkus,
            skuRequired
          )
        }
        return (
          <ArchetypeModelFields
            key={`attrs-${run.fields.map((f) => f.key).join('-')}-${idx}`}
            fields={run.fields}
            values={attributeValues}
            dimensionValuesMap={dimensionValuesMap}
            onChangeValue={onAttributeChange}
            onUploadMedia={onUploadMedia}
            onMediaError={onMediaError}
            disabled={disabled}
            bare
            preserveOrder
            tenantId={tenantId}
            onColorPaletteUpdated={onColorPaletteUpdated}
            searchTags={searchTags}
            onChangeSearchTags={onChangeSearchTags}
            suggestedSearchTags={suggestedSearchTags}
          />
        )
      })}
      {hasCost && hasPrice ? (
        <div className="ecu-companies-form__field ecu-companies-form__field--span-2">
          <CatalogPricingMarginBar
            costPrice={nativeValues.costPrice}
            basePrice={nativeValues.basePrice}
          />
        </div>
      ) : null}
    </div>
  )
}

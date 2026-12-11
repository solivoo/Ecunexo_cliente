import { useMemo, useState, type ChangeEvent } from 'react'
import { NumberBox, Select, TextArea, TextBox } from 'glubox'
import { EcuMediaListInput, EcuTagInput } from '@/components/ui'
import { ListOptionSelect } from '@/pages/catalog/ListOptionSelect'
import { NamedColorSelect } from '@/pages/catalog/NamedColorSelect'
import {
  isColorDimension,
  parseMediaValue,
  type ArchetypeAttributeField,
  type DimensionLookup,
} from '@/lib/catalogArchetype'
import { upsertSystemNamedColor } from '@/lib/catalogNamedColors'
import type { TenantMediaAssetDto } from '@/types/catalogApi'
import { NamedColorPopup } from '@/pages/catalog/NamedColorPopup'
import { CatalogPricingMarginBar } from '@/pages/catalog/CatalogPricingMarginBar'
import './variantMatrixBuilder.css'

export type VariantDimensionOption = {
  name: string
  values: string[]
  type?: string
}

export type VariantPhysicalFieldsProps = {
  readonly sku: string
  readonly onSkuChange: (value: string) => void
  readonly barcode: string
  readonly onBarcodeChange: (value: string) => void
  readonly costPrice?: string
  readonly onCostPriceChange?: (value: string) => void
  readonly basePrice?: string
  readonly onBasePriceChange?: (value: string) => void
  readonly weightKg?: string
  readonly onWeightKgChange?: (value: string) => void
  readonly dimensions: readonly VariantDimensionOption[]
  /** Valores de dimensión; clave = nombre de dimensión en minúsculas. */
  readonly dimensionValues: Record<string, string>
  readonly onDimensionChange: (dimName: string, value: string) => void
  readonly variantAttributeFields: readonly ArchetypeAttributeField[]
  /** Valores de atributos de plantilla; clave = field.key. */
  readonly attributeValues: Record<string, string>
  readonly onAttributeChange: (key: string, value: string) => void
  readonly dimensionValuesMap: Map<string, DimensionLookup>
  readonly disabled?: boolean
  readonly skuError?: boolean
  readonly skuErrorMessage?: string
  readonly onUploadMedia?: (file: File) => Promise<TenantMediaAssetDto>
  readonly onMediaError?: (message: string) => void
  readonly className?: string
  /** Para persistir colores nombrados en la paleta del sistema. */
  readonly tenantId?: string | null
  readonly onNamedColorCreated?: (name: string, hex: string) => void
  readonly onPaletteUpdated?: () => void | Promise<void>
  readonly searchTags?: readonly string[]
  readonly onChangeSearchTags?: (tags: string[]) => void
  /** Columnas nativas opcionales (según plantilla). Default: visibles si hay handler. */
  readonly showBarcode?: boolean
  readonly showWeight?: boolean
}

function normalizeKey(key: string): string {
  return key.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function isNameField(key: string): boolean {
  const n = normalizeKey(key)
  return n === 'nombre' || n === 'name'
}

function isDescField(key: string): boolean {
  const n = normalizeKey(key)
  return n === 'descripcion' || n === 'description'
}

function isTagField(key: string): boolean {
  const n = normalizeKey(key)
  return n === 'tag' || n === 'tags' || n === 'etiqueta' || n === 'etiquetas'
}

/**
 * Campos físicos de una variante con el mismo layout que la fila de
 * VariantMatrixBuilder (SKU → Nombre → dims → barcode → attrs / TextArea).
 */
export function VariantPhysicalFields({
  sku,
  onSkuChange,
  barcode,
  onBarcodeChange,
  costPrice = '',
  onCostPriceChange,
  basePrice = '',
  onBasePriceChange,
  weightKg = '',
  onWeightKgChange,
  dimensions,
  dimensionValues,
  onDimensionChange,
  variantAttributeFields,
  attributeValues,
  onAttributeChange,
  dimensionValuesMap,
  disabled = false,
  skuError = false,
  skuErrorMessage,
  onUploadMedia,
  onMediaError,
  className,
  tenantId = null,
  onNamedColorCreated,
  onPaletteUpdated,
  searchTags,
  onChangeSearchTags,
  showBarcode = true,
  showWeight = true,
}: VariantPhysicalFieldsProps) {
  const [namedColorDim, setNamedColorDim] = useState<string | null>(null)
  const [namedColorBusy, setNamedColorBusy] = useState(false)

  const nameField = useMemo(
    () => variantAttributeFields.find((f) => isNameField(f.key)) ?? null,
    [variantAttributeFields]
  )

  const fieldsAfterSku = useMemo(
    () => variantAttributeFields.filter((f) => !isNameField(f.key)),
    [variantAttributeFields]
  )

  const getAttr = (key: string) => {
    const direct = attributeValues[key]
    if (direct !== undefined) return direct
    const lower = key.trim().toLowerCase()
    for (const [k, v] of Object.entries(attributeValues)) {
      if (k.trim().toLowerCase() === lower) return v
    }
    return ''
  }

  return (
    <div className={`ecu-variant-sub-item-row${className ? ` ${className}` : ''}`}>
      <div className="ecu-variant-sub-item-field">
        <label className="ecu-variant-sub-item-label">SKU *</label>
        <TextBox
          size="sm"
          variant="outline"
          value={sku}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onSkuChange(e.target.value.toUpperCase())}
          placeholder="Ej. VAR-001"
          error={skuError}
          errorMessage={skuErrorMessage}
          disabled={disabled}
          fullWidth
        />
      </div>

      {nameField ? (
        <div className="ecu-variant-sub-item-field">
          <label className="ecu-variant-sub-item-label">{nameField.key}</label>
          <TextBox
            size="sm"
            variant="outline"
            value={getAttr(nameField.key)}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              onAttributeChange(nameField.key, e.target.value)
            }
            placeholder="Nombre de la variante"
            disabled={disabled}
            fullWidth
          />
        </div>
      ) : null}

      {dimensions.map((dim) => {
        const currentVal = dimensionValues[dim.name.toLowerCase()] ?? ''
        const lookup = dimensionValuesMap.get(dim.name.trim().toLowerCase())
        const availableVals = Array.from(
          new Set([...(dim.values ?? []), ...(lookup?.values ?? [])])
        )
        const isColor =
          dim.type === 'color' || lookup?.isColor || isColorDimension(dim.name)

        return (
          <div key={dim.name} className="ecu-variant-sub-item-field">
            <label className="ecu-variant-sub-item-label">{dim.name}</label>
            {isColor ? (
              <Select
                size="sm"
                variant="outline"
                value={currentVal}
                onChange={(val: string) => {
                  if (val === '__add_new__') {
                    setNamedColorDim(dim.name)
                    return
                  }
                  onDimensionChange(dim.name, val)
                }}
                options={[
                  ...(currentVal && !availableVals.includes(currentVal)
                    ? [{ value: currentVal, label: currentVal }]
                    : []),
                  ...availableVals.map((v) => {
                    const hex = lookup?.colorHexByName?.[v] ?? lookup?.colorHexByName?.[v.toLowerCase()]
                    return { value: v, label: hex ? `${v} (${hex})` : v }
                  }),
                  { value: '__add_new__', label: '+ Nuevo color...' },
                ]}
                disabled={disabled}
                fullWidth
              />
            ) : availableVals.length > 0 ? (
              <ListOptionSelect
                size="sm"
                value={currentVal}
                options={availableVals}
                allowEmpty={false}
                onChange={(val) => onDimensionChange(dim.name, val)}
                attributeName={dim.name}
                tenantId={tenantId}
                onAdded={onPaletteUpdated}
                disabled={disabled}
              />
            ) : (
              <TextBox
                size="sm"
                variant="outline"
                value={currentVal}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  onDimensionChange(dim.name, e.target.value)
                }
                disabled={disabled}
                fullWidth
              />
            )}
          </div>
        )
      })}

      {showBarcode ? (
        <div className="ecu-variant-sub-item-field">
          <label className="ecu-variant-sub-item-label">Cód. Barras</label>
          <TextBox
            size="sm"
            variant="outline"
            value={barcode}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              onBarcodeChange(e.target.value.toUpperCase())
            }
            placeholder="EAN / UPC (opc.)"
            disabled={disabled}
            fullWidth
          />
        </div>
      ) : null}

      {onCostPriceChange && (
        <div className="ecu-variant-sub-item-field">
          <label className="ecu-variant-sub-item-label">Precio base / Costo ($)</label>
          <NumberBox
            size="sm"
            variant="outline"
            min={0}
            step={0.01}
            value={costPrice !== '' ? Number(costPrice) : undefined}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onCostPriceChange(e.target.value)}
            placeholder="0.00"
            disabled={disabled}
            fullWidth
          />
        </div>
      )}

      {onBasePriceChange && (
        <div className="ecu-variant-sub-item-field">
          <label className="ecu-variant-sub-item-label">PVP ($)</label>
          <NumberBox
            size="sm"
            variant="outline"
            min={0}
            step={0.01}
            value={basePrice !== '' ? Number(basePrice) : undefined}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onBasePriceChange(e.target.value)}
            placeholder="0.00"
            disabled={disabled}
            fullWidth
          />
        </div>
      )}

      {showWeight && onWeightKgChange ? (
        <div className="ecu-variant-sub-item-field">
          <label className="ecu-variant-sub-item-label">Peso (kg)</label>
          <NumberBox
            size="sm"
            variant="outline"
            min={0}
            step={0.01}
            value={weightKg !== '' ? Number(weightKg) : undefined}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onWeightKgChange(e.target.value)}
            placeholder="0.00"
            disabled={disabled}
            fullWidth
          />
        </div>
      ) : null}

      {(onCostPriceChange || onBasePriceChange) && (
        <div className="ecu-variant-sub-item-field">
          <label className="ecu-variant-sub-item-label">Ganancia / Margen</label>
          <CatalogPricingMarginBar costPrice={costPrice} basePrice={basePrice} compact />
        </div>
      )}

      {fieldsAfterSku.map((field) => {
        const lookup = dimensionValuesMap.get(field.key.trim().toLowerCase())
        const dataType = lookup?.dataType ?? 'text'
        const value = getAttr(field.key)
        const isDesc = isDescField(field.key)
        const spanWide =
          dataType === 'media' ||
          dataType === 'colorlist' ||
          dataType === 'multiselect' ||
          isDesc

        return (
          <div
            key={`attr-${field.key}`}
            className={`ecu-variant-sub-item-field${spanWide ? ' ecu-variant-sub-item-field--span-4' : ''}`}
          >
            <label className="ecu-variant-sub-item-label">{field.key}</label>
            {dataType === 'boolean' ? (
              <Select
                size="sm"
                variant="outline"
                value={value}
                onChange={(v: string) => onAttributeChange(field.key, v)}
                options={[
                  { value: '', label: 'Sin definir' },
                  { value: 'true', label: 'Sí' },
                  { value: 'false', label: 'No' },
                ]}
                disabled={disabled}
                fullWidth
              />
            ) : dataType === 'number' ? (
              <NumberBox
                size="sm"
                variant="outline"
                value={value}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  onAttributeChange(field.key, e.target.value)
                }
                step={1}
                disabled={disabled}
                fullWidth
              />
            ) : dataType === 'color' || dataType === 'colorlist' ? (
              <NamedColorSelect
                multiValues={value
                  .split(',')
                  .map((v) => v.trim())
                  .filter(Boolean)}
                onMultiChange={(names) => onAttributeChange(field.key, names.join(', '))}
                dimensionValuesMap={dimensionValuesMap}
                tenantId={tenantId}
                onPaletteUpdated={onPaletteUpdated}
                disabled={disabled}
                allowEmpty
                emptyLabel="Ninguno"
              />
            ) : dataType === 'multiselect' && isTagField(field.key) && searchTags !== undefined && onChangeSearchTags ? (
              <EcuTagInput
                tags={[...searchTags]}
                suggestedTags={lookup?.values ?? []}
                onChange={(nextTags: string[]) => onChangeSearchTags(nextTags)}
                placeholder={`Añadir ${field.key}...`}
                disabled={disabled}
              />
            ) : dataType === 'multiselect' ? (
              <EcuTagInput
                tags={value
                  .split(',')
                  .map((v) => v.trim().replace(/^#+/, '').trim())
                  .filter(Boolean)}
                suggestedTags={lookup?.values ?? []}
                onChange={(tags: string[]) => onAttributeChange(field.key, tags.join(', '))}
                placeholder={`Añadir ${field.key}...`}
                disabled={disabled}
              />
            ) : dataType === 'media' ? (
              <EcuMediaListInput
                media={parseMediaValue(value)}
                onChange={(media: TenantMediaAssetDto[]) =>
                  onAttributeChange(field.key, media.length > 0 ? JSON.stringify(media) : '')
                }
                onUpload={onUploadMedia}
                onError={onMediaError}
                disabled={disabled}
              />
            ) : (lookup?.values.length ?? 0) > 0 ? (
              <ListOptionSelect
                size="sm"
                value={value}
                options={lookup?.values ?? []}
                onChange={(v) => onAttributeChange(field.key, v)}
                attributeName={field.key}
                tenantId={tenantId}
                onAdded={onPaletteUpdated}
                disabled={disabled}
              />
            ) : isDesc ? (
              <TextArea
                size="sm"
                variant="outline"
                value={value}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
                  onAttributeChange(field.key, e.target.value)
                }
                placeholder="Descripción de la variante"
                rows={2}
                resize="vertical"
                disabled={disabled}
                fullWidth
              />
            ) : (
              <TextBox
                size="sm"
                variant="outline"
                value={value}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  onAttributeChange(field.key, e.target.value)
                }
                disabled={disabled}
                fullWidth
              />
            )}
          </div>
        )
      })}

      {namedColorDim ? (
        <NamedColorPopup
          key={`vpf-${namedColorDim}`}
          open
          title={`Nuevo color (${namedColorDim})`}
          busy={namedColorBusy}
          onClose={() => !namedColorBusy && setNamedColorDim(null)}
          onConfirm={async (color) => {
            setNamedColorBusy(true)
            try {
              if (tenantId) {
                await upsertSystemNamedColor(tenantId, color)
              }
              onNamedColorCreated?.(color.name, color.hex)
              onDimensionChange(namedColorDim, color.name)
              setNamedColorDim(null)
            } finally {
              setNamedColorBusy(false)
            }
          }}
        />
      ) : null}
    </div>
  )
}

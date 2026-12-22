import { useRef, useState } from "react"
import {
  X,
  Upload,
  Plus,
  Trash2,
  Image as ImageIcon,
  Save,
  AlertCircle,
  Loader2,
  Star,
} from "lucide-react"
import { apiFetch } from "../../lib/api"
import { discountPercent, formatVndFromXu } from "../../lib/format"
import type { Category, Product, ProductFaq, ProductVariant } from "../../lib/types"

interface AdminProductEditorProps {
  product: Product | null
  categories: Category[]
  onClose: () => void
  onSaved: (message: string) => void
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ""))
    reader.onerror = () => reject(new Error("Không đọc được file ảnh."))
    reader.readAsDataURL(file)
  })
}

export function AdminProductEditor({
  product,
  categories,
  onClose,
  onSaved,
}: AdminProductEditorProps) {
  const isEditing = Boolean(product)
  const fileRef = useRef<HTMLInputElement>(null)
  const galleryFileRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState(product?.name ?? "")
  const [slug, setSlug] = useState(product?.slug ?? "")
  const [slugTouched, setSlugTouched] = useState(isEditing)
  const [categoryId, setCategoryId] = useState(product?.category_id ?? categories[0]?.id ?? "")
  const [badge, setBadge] = useState(product?.fulfillment_config?.badge ?? "")
  const [shortDesc, setShortDesc] = useState(product?.short_description ?? "")
  const [description, setDescription] = useState(product?.description ?? "")
  const [tagsText, setTagsText] = useState((product?.tags ?? []).join(", "))
  const [sortOrder, setSortOrder] = useState(product?.sort_order ?? 10)
  const [visibility, setVisibility] = useState<"public" | "tenant_only">(
    product?.visibility ?? "public",
  )
  const [isActive, setIsActive] = useState(product?.is_active !== false)
  const [deliveryMode, setDeliveryMode] = useState<"subscription_months" | "license_key" | "digital_file">(
    (product?.fulfillment_config?.delivery_mode as "subscription_months" | "license_key" | "digital_file") ??
      "subscription_months",
  )
  const [warrantyNote, setWarrantyNote] = useState(product?.fulfillment_config?.warranty_note ?? "")
  const [thumbnailUrl, setThumbnailUrl] = useState(product?.thumbnail_url ?? "")
  const [gallery, setGallery] = useState<string[]>(product?.fulfillment_config?.gallery ?? [])
  const [galleryInput, setGalleryInput] = useState("")
  const [highlightsText, setHighlightsText] = useState(
    (product?.fulfillment_config?.highlights ?? []).join("\n"),
  )
  const [guideText, setGuideText] = useState(
    (product?.fulfillment_config?.activation_guide ?? []).join("\n"),
  )
  const [faqs, setFaqs] = useState<ProductFaq[]>(product?.fulfillment_config?.faqs ?? [])

  // Initial variant fields when creating a new product
  const [initSku, setInitSku] = useState("")
  const [initName, setInitName] = useState("1 Tháng")
  const [initPrice, setInitPrice] = useState(199)
  const [initCompareAt, setInitCompareAt] = useState<string>("")
  const [initCost, setInitCost] = useState(140)
  const [initMonths, setInitMonths] = useState(1)
  const [initWarrantyDays, setInitWarrantyDays] = useState(30)

  // Existing variants management
  const [variants, setVariants] = useState<ProductVariant[]>(product?.variants ?? [])
  const [newVarSku, setNewVarSku] = useState("")
  const [newVarName, setNewVarName] = useState("")
  const [newVarPrice, setNewVarPrice] = useState(199)
  const [newVarCompareAt, setNewVarCompareAt] = useState("")
  const [newVarCost, setNewVarCost] = useState(140)
  const [newVarMonths, setNewVarMonths] = useState(1)
  const [newVarWarranty, setNewVarWarranty] = useState(30)
  const [addingVar, setAddingVar] = useState(false)

  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState("")
  const [variantMsg, setVariantMsg] = useState("")

  const uploadImage = async (file: File, isGallery = false) => {
    if (!file.type.startsWith("image/")) {
      setError("Chỉ hỗ trợ file ảnh (JPEG, PNG, WEBP, GIF).")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Dung lượng ảnh tối đa 5MB.")
      return
    }
    setUploading(true)
    setError("")
    try {
      const b64 = await fileToBase64(file)
      const res = await apiFetch<{ url: string }>("/admin/media/upload", {
        method: "POST",
        body: JSON.stringify({
          filename: file.name,
          content_type: file.type,
          data_base64: b64,
          folder: "products",
        }),
      })
      if (isGallery) {
        setGallery((prev) => [...prev, res.url])
      } else {
        setThumbnailUrl(res.url)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload ảnh thất bại.")
    } finally {
      setUploading(false)
    }
  }

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    const cleanSlug = slug.trim() || slugify(name)
    if (!name.trim() || !cleanSlug || !categoryId) {
      setError("Vui lòng nhập đầy đủ Tên, Slug và Danh mục.")
      return
    }

    const payload = {
      category_id: categoryId,
      name: name.trim(),
      slug: cleanSlug,
      short_description: shortDesc.trim() || null,
      description: description.trim() || null,
      thumbnail_url: thumbnailUrl.trim() || null,
      visibility,
      is_active: isActive,
      sort_order: Number(sortOrder) || 10,
      tags: tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      delivery_mode: deliveryMode,
      requires_input: deliveryMode === "subscription_months",
      input_label: deliveryMode === "subscription_months" ? "Email / tài khoản cần nâng cấp" : null,
      is_perpetual: deliveryMode === "license_key",
      badge: badge.trim() || null,
      warranty_note: warrantyNote.trim() || null,
      gallery,
      highlights: highlightsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      activation_guide: guideText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      faqs: faqs.filter((f) => f.q.trim() && f.a.trim()),
    }

    setSaving(true)
    try {
      if (isEditing && product) {
        await apiFetch(`/admin/products/${product.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        })
        onSaved(`Đã lưu thay đổi cho "${name.trim()}"!`)
      } else {
        const res = await apiFetch<{ product: { id: string } }>("/admin/products", {
          method: "POST",
          body: JSON.stringify(payload),
        })
        const sku =
          initSku.trim().toUpperCase() ||
          `${cleanSlug.toUpperCase().replace(/[^A-Z0-9]+/g, "-")}-${
            deliveryMode === "license_key" ? "PERM" : `${initMonths}M`
          }`
        await apiFetch("/admin/variants", {
          method: "POST",
          body: JSON.stringify({
            product_id: res.product.id,
            sku,
            name: initName.trim() || (deliveryMode === "license_key" ? "Vĩnh viễn · 1 PC" : `${initMonths} Tháng`),
            delivery_mode: deliveryMode,
            duration_months: deliveryMode === "subscription_months" ? Number(initMonths) : null,
            is_perpetual: deliveryMode === "license_key",
            price_credits: Number(initPrice),
            compare_at_credits: initCompareAt ? Number(initCompareAt) : null,
            cost_credits: Number(initCost),
            warranty_days: Number(initWarrantyDays) || 0,
          }),
        })
        onSaved(`Đã tạo sản phẩm "${name.trim()}" cùng gói đầu tiên!`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu sản phẩm thất bại.")
    } finally {
      setSaving(false)
    }
  }

  const updateLocalVar = (id: string, patch: Partial<ProductVariant>) => {
    setVariants((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)))
  }

  const handleSaveVariant = async (v: ProductVariant) => {
    setError("")
    setVariantMsg("")
    try {
      await apiFetch(`/admin/variants/${v.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          sku: v.sku,
          name: v.name,
          price_credits: Number(v.price_credits),
          compare_at_credits: v.compare_at_credits ? Number(v.compare_at_credits) : null,
          is_active: v.is_active !== false,
          cost_credits: Number(v.fulfillment_payload?.cost_credits ?? 0),
          duration_months: v.fulfillment_payload?.duration_months ?? null,
          warranty_days: Number(v.fulfillment_payload?.warranty_days ?? 0),
        }),
      })
      setVariantMsg(`Đã cập nhật biến thể ${v.sku}`)
      setTimeout(() => setVariantMsg(""), 2500)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cập nhật biến thể thất bại.")
    }
  }

  const handleDeleteVariant = async (id: string) => {
    if (!window.confirm("Xóa (hoặc ẩn nếu đã có đơn hàng) biến thể này?")) return
    setError("")
    try {
      await apiFetch(`/admin/variants/${id}`, { method: "DELETE" })
      setVariants((prev) => prev.filter((v) => v.id !== id))
      setVariantMsg("Đã xóa/ẩn biến thể.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa biến thể thất bại.")
    }
  }

  const handleAddVariant = async () => {
    if (!product) return
    if (!newVarSku.trim() || !newVarName.trim()) {
      setError("Nhập SKU và Tên biến thể mới.")
      return
    }
    setAddingVar(true)
    setError("")
    try {
      const res = await apiFetch<{ variant: ProductVariant }>("/admin/variants", {
        method: "POST",
        body: JSON.stringify({
          product_id: product.id,
          sku: newVarSku.trim().toUpperCase(),
          name: newVarName.trim(),
          delivery_mode: deliveryMode,
          duration_months: deliveryMode === "subscription_months" ? Number(newVarMonths) : null,
          is_perpetual: deliveryMode === "license_key",
          price_credits: Number(newVarPrice),
          compare_at_credits: newVarCompareAt ? Number(newVarCompareAt) : null,
          cost_credits: Number(newVarCost),
          warranty_days: Number(newVarWarranty) || 0,
        }),
      })
      setVariants((prev) => [
        ...prev,
        {
          ...res.variant,
          price_credits: Number(res.variant.price_credits),
          compare_at_credits: res.variant.compare_at_credits
            ? Number(res.variant.compare_at_credits)
            : null,
        },
      ])
      setNewVarSku("")
      setNewVarName("")
      setNewVarCompareAt("")
      setVariantMsg("Đã thêm biến thể mới!")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Thêm biến thể thất bại.")
    } finally {
      setAddingVar(false)
    }
  }

  const catName = categories.find((c) => c.id === categoryId)?.name ?? "Danh mục"
  const previewPrice = isEditing
    ? Math.min(...(variants.length ? variants.map((v) => v.price_credits) : [0]))
    : initPrice
  const previewCompare = isEditing
    ? variants[0]?.compare_at_credits ?? null
    : initCompareAt
      ? Number(initCompareAt)
      : null
  const previewDiscount = discountPercent(previewPrice, previewCompare)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B0B0E] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-zinc-50">
              {isEditing ? `Chỉnh sửa: ${product?.name}` : "Thêm sản phẩm mới"}
            </h2>
            <p className="text-xs text-zinc-400">
              Upload ảnh lên <code className="mono">store-media</code>, chỉnh nội dung trang chi tiết{" "}
              <code className="mono">/p/{slug || "slug"}</code> và cấu hình giá vốn.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/[0.08] p-2 text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-5 lg:grid-cols-[1fr_300px] sm:p-6">
          <form id="product-editor-form" onSubmit={handleSaveProduct} className="space-y-6">
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            {/* Section 1: Basic Info */}
            <section className="surface-card space-y-4 rounded-xl p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                1. Thông tin cơ bản
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Tên sản phẩm *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      if (!slugTouched) setSlug(slugify(e.target.value))
                    }}
                    placeholder="vd: Google Workspace Business + Gemini AI"
                    className="input-dark"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Đường dẫn (slug) *
                  </label>
                  <input
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true)
                      setSlug(slugify(e.target.value))
                    }}
                    placeholder="google-workspace-gemini"
                    className="input-dark mono"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">Danh mục *</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="input-dark"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Hình thức giao hàng
                  </label>
                  <select
                    value={deliveryMode}
                    onChange={(e) =>
                      setDeliveryMode(
                        e.target.value as "subscription_months" | "license_key" | "digital_file",
                      )
                    }
                    className="input-dark"
                  >
                    <option value="subscription_months">Thuê bao theo tháng (kích hoạt tay)</option>
                    <option value="license_key">License Key / Tài khoản (giao kho tự động)</option>
                    <option value="digital_file">Tài nguyên số / Digital File</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Nhãn nổi bật (tùy chọn)
                  </label>
                  <input
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="vd: Bán chạy, Mới, Giá tốt"
                    className="input-dark"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Mô tả ngắn (hiển thị trên thẻ sản phẩm)
                  </label>
                  <input
                    value={shortDesc}
                    onChange={(e) => setShortDesc(e.target.value)}
                    placeholder="1-2 câu ngắn gọn nêu giá trị chính..."
                    className="input-dark"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Mô tả chi tiết (hiển thị tại trang /p/{slug || "slug"})
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Giới thiệu đầy đủ quyền lợi, phạm vi sử dụng, lưu ý bảo hành..."
                    className="input-dark"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Tags (phân cách bằng dấu phẩy)
                  </label>
                  <input
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="ai, gemini, workspace"
                    className="input-dark"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Ghi chú bảo hành
                  </label>
                  <input
                    value={warrantyNote}
                    onChange={(e) => setWarrantyNote(e.target.value)}
                    placeholder="vd: Bảo hành 1 đổi 1 suốt thời gian gói"
                    className="input-dark"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">Hiển thị</label>
                    <select
                      value={visibility}
                      onChange={(e) => setVisibility(e.target.value as "public" | "tenant_only")}
                      className="input-dark"
                    >
                      <option value="public">Công khai</option>
                      <option value="tenant_only">Chỉ nội bộ</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">Thứ tự</label>
                    <input
                      type="number"
                      value={sortOrder}
                      onChange={(e) => setSortOrder(Number(e.target.value))}
                      className="input-dark"
                    />
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-2.5 self-end pb-2.5 text-xs text-zinc-200">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  Đang mở bán trên cửa hàng
                </label>
              </div>
            </section>

            {/* Section 2: Cover & Gallery */}
            <section className="surface-card space-y-4 rounded-xl p-5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  2. Hình ảnh minh họa &amp; Gallery (16:10)
                </div>
                {uploading && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang tải lên...
                  </span>
                )}
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragOver(false)
                  const file = e.dataTransfer.files?.[0]
                  if (file) uploadImage(file, false)
                }}
                onClick={() => fileRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-5 text-center transition-colors ${
                  dragOver
                    ? "border-emerald-500 bg-emerald-500/10"
                    : "border-white/15 bg-[#0D0D10] hover:border-white/30"
                }`}
              >
                <Upload className="h-5 w-5 text-zinc-400" />
                <div className="mt-2 text-xs font-medium text-zinc-200">
                  Kéo thả ảnh bìa vào đây hoặc bấm để chọn file
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500">
                  JPEG / PNG / WEBP / GIF · Tối đa 5MB · Khuyến nghị tỉ lệ 16:10
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) uploadImage(f, false)
                    e.target.value = ""
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Hoặc dán trực tiếp URL ảnh bìa
                </label>
                <input
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder="https://.../products/cover.jpg"
                  className="input-dark mono !text-xs"
                />
              </div>

              <div className="border-t border-white/[0.06] pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-300">
                    Gallery ảnh phụ ({gallery.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => galleryFileRef.current?.click()}
                    className="btn-secondary !px-2.5 !py-1 !text-[11px]"
                  >
                    <Plus className="h-3 w-3" /> Upload ảnh phụ
                  </button>
                  <input
                    ref={galleryFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) uploadImage(f, true)
                      e.target.value = ""
                    }}
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    value={galleryInput}
                    onChange={(e) => setGalleryInput(e.target.value)}
                    placeholder="Dán URL ảnh phụ rồi bấm Thêm"
                    className="input-dark mono !py-2 !text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (galleryInput.trim()) {
                        setGallery((prev) => [...prev, galleryInput.trim()])
                        setGalleryInput("")
                      }
                    }}
                    className="btn-secondary shrink-0 !py-2 !text-xs"
                  >
                    Thêm
                  </button>
                </div>
                {gallery.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                    {gallery.map((url, idx) => (
                      <div
                        key={url + idx}
                        className="group relative aspect-[16/10] overflow-hidden rounded-lg border border-white/[0.08] bg-[#0D0D10]"
                      >
                        <img src={url} alt="" className="h-full w-full object-cover" />
                        <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => setThumbnailUrl(url)}
                            title="Đặt làm ảnh bìa"
                            className="rounded bg-zinc-100 p-1 text-zinc-950"
                          >
                            <Star className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setGallery((prev) => prev.filter((_, i) => i !== idx))}
                            title="Xóa ảnh"
                            className="rounded bg-rose-500 p-1 text-white"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Section 3: Detail Page Content */}
            <section className="surface-card space-y-4 rounded-xl p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                3. Nội dung thuyết phục (trang chi tiết)
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Tính năng nổi bật (mỗi dòng 1 ý)
                </label>
                <textarea
                  rows={4}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  placeholder={"Bản quyền chính hãng, gia hạn linh hoạt\nGiao thông tin qua email trong vài phút\nHỗ trợ kỹ thuật trực tiếp qua Telegram"}
                  className="input-dark !text-xs"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Các bước nhận &amp; kích hoạt (mỗi dòng 1 bước)
                </label>
                <textarea
                  rows={4}
                  value={guideText}
                  onChange={(e) => setGuideText(e.target.value)}
                  placeholder={"Thanh toán qua VietQR / MoMo / Ví Xu\nNhận mã kích hoạt hoặc email xác nhận\nĐăng nhập kiểm tra và bắt đầu sử dụng"}
                  className="input-dark !text-xs"
                />
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-300">
                    Câu hỏi thường gặp ({faqs.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => setFaqs((prev) => [...prev, { q: "", a: "" }])}
                    className="btn-secondary !px-2.5 !py-1 !text-[11px]"
                  >
                    <Plus className="h-3 w-3" /> Thêm câu hỏi
                  </button>
                </div>
                <div className="space-y-2.5">
                  {faqs.map((faq, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-lg border border-white/[0.08] bg-[#0D0D10] p-3"
                    >
                      <div className="flex gap-2">
                        <input
                          value={faq.q}
                          onChange={(e) =>
                            setFaqs((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, q: e.target.value } : x)),
                            )
                          }
                          placeholder="Câu hỏi..."
                          className="input-dark !py-1.5 !text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-lg border border-white/[0.08] px-2 text-zinc-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={faq.a}
                        onChange={(e) =>
                          setFaqs((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, a: e.target.value } : x)),
                          )
                        }
                        placeholder="Câu trả lời..."
                        className="input-dark !py-1.5 !text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Section 4: Variants (Create vs Edit) */}
            <section className="surface-card space-y-4 rounded-xl p-5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  4. Biến thể, Giá bán &amp; Giá vốn (1 Xu = 1.000đ)
                </div>
                {variantMsg && (
                  <span className="text-xs font-medium text-emerald-400">{variantMsg}</span>
                )}
              </div>

              {!isEditing ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">SKU mặc định</label>
                    <input
                      value={initSku}
                      onChange={(e) => setInitSku(e.target.value)}
                      placeholder="Tự sinh từ slug"
                      className="input-dark mono !py-2 !text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-zinc-400">Tên gói *</label>
                    <input
                      value={initName}
                      onChange={(e) => setInitName(e.target.value)}
                      placeholder="vd: 1 Tháng · Vĩnh viễn 1 PC"
                      className="input-dark !py-2 !text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Giá bán (Xu)</label>
                    <input
                      type="number"
                      min={1}
                      value={initPrice}
                      onChange={(e) => setInitPrice(Number(e.target.value))}
                      className="input-dark mono !py-2 !text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Giá gốc gạch bỏ (Xu)</label>
                    <input
                      type="number"
                      min={0}
                      value={initCompareAt}
                      onChange={(e) => setInitCompareAt(e.target.value)}
                      placeholder="Tùy chọn"
                      className="input-dark mono !py-2 !text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Giá vốn (Xu)</label>
                    <input
                      type="number"
                      min={0}
                      value={initCost}
                      onChange={(e) => setInitCost(Number(e.target.value))}
                      className="input-dark mono !py-2 !text-xs"
                    />
                  </div>
                  {deliveryMode === "subscription_months" && (
                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-400">Số tháng</label>
                      <input
                        type="number"
                        min={1}
                        value={initMonths}
                        onChange={(e) => setInitMonths(Number(e.target.value))}
                        className="input-dark mono !py-2 !text-xs"
                      />
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Bảo hành (ngày)</label>
                    <input
                      type="number"
                      min={0}
                      value={initWarrantyDays}
                      onChange={(e) => setInitWarrantyDays(Number(e.target.value))}
                      className="input-dark mono !py-2 !text-xs"
                    />
                  </div>
                  <div className="flex items-end text-xs text-emerald-400">
                    Lãi: {formatVndFromXu(initPrice - initCost)} (
                    {initPrice > 0 ? Math.round(((initPrice - initCost) / initPrice) * 100) : 0}%)
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {variants.map((v) => {
                    const cost = Number(v.fulfillment_payload?.cost_credits ?? 0)
                    const profit = v.price_credits - cost
                    const margin = v.price_credits > 0 ? Math.round((profit / v.price_credits) * 100) : 0
                    return (
                      <div
                        key={v.id}
                        className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0D0D10] p-3.5"
                      >
                        <div className="grid gap-2.5 sm:grid-cols-4">
                          <div>
                            <label className="mb-1 block text-[10px] text-zinc-500">SKU</label>
                            <input
                              value={v.sku}
                              onChange={(e) => updateLocalVar(v.id, { sku: e.target.value.toUpperCase() })}
                              className="input-dark mono !py-1.5 !text-xs"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[10px] text-zinc-500">Tên gói</label>
                            <input
                              value={v.name}
                              onChange={(e) => updateLocalVar(v.id, { name: e.target.value })}
                              className="input-dark !py-1.5 !text-xs"
                            />
                          </div>
                          <div className="flex items-end justify-between pb-1.5 text-[11px]">
                            <span className={profit >= 0 ? "text-emerald-400" : "text-rose-400"}>
                              Lãi {formatVndFromXu(profit)} ({margin}%)
                            </span>
                            <label className="flex items-center gap-1 text-zinc-400">
                              <input
                                type="checkbox"
                                checked={v.is_active !== false}
                                onChange={(e) => updateLocalVar(v.id, { is_active: e.target.checked })}
                                className="accent-emerald-500"
                              />
                              Bật
                            </label>
                          </div>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-5">
                          <div>
                            <label className="mb-1 block text-[10px] text-zinc-500">Giá bán (Xu)</label>
                            <input
                              type="number"
                              value={v.price_credits}
                              onChange={(e) =>
                                updateLocalVar(v.id, { price_credits: Number(e.target.value) })
                              }
                              className="input-dark mono !py-1.5 !text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[10px] text-zinc-500">Giá gốc (Xu)</label>
                            <input
                              type="number"
                              value={v.compare_at_credits ?? ""}
                              onChange={(e) =>
                                updateLocalVar(v.id, {
                                  compare_at_credits: e.target.value ? Number(e.target.value) : null,
                                })
                              }
                              className="input-dark mono !py-1.5 !text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[10px] text-zinc-500">Giá vốn (Xu)</label>
                            <input
                              type="number"
                              value={cost}
                              onChange={(e) =>
                                updateLocalVar(v.id, {
                                  fulfillment_payload: {
                                    ...v.fulfillment_payload,
                                    cost_credits: Number(e.target.value),
                                  },
                                })
                              }
                              className="input-dark mono !py-1.5 !text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[10px] text-zinc-500">Tháng / BH ngày</label>
                            <div className="flex gap-1">
                              <input
                                type="number"
                                placeholder="T"
                                value={v.fulfillment_payload?.duration_months ?? ""}
                                onChange={(e) =>
                                  updateLocalVar(v.id, {
                                    fulfillment_payload: {
                                      ...v.fulfillment_payload,
                                      duration_months: e.target.value ? Number(e.target.value) : null,
                                    },
                                  })
                                }
                                className="input-dark mono !px-2 !py-1.5 !text-xs"
                                title="Số tháng"
                              />
                              <input
                                type="number"
                                placeholder="BH"
                                value={v.fulfillment_payload?.warranty_days ?? 0}
                                onChange={(e) =>
                                  updateLocalVar(v.id, {
                                    fulfillment_payload: {
                                      ...v.fulfillment_payload,
                                      warranty_days: Number(e.target.value),
                                    },
                                  })
                                }
                                className="input-dark mono !px-2 !py-1.5 !text-xs"
                                title="Số ngày bảo hành"
                              />
                            </div>
                          </div>
                          <div className="flex items-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveVariant(v)}
                              className="btn-accent flex-1 !px-2.5 !py-1.5 !text-xs"
                            >
                              Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteVariant(v.id)}
                              className="rounded-lg border border-white/[0.08] p-1.5 text-zinc-400 hover:border-rose-500/30 hover:text-rose-400"
                              title="Xóa biến thể"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}

                  {/* Add new variant inline */}
                  <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-3.5">
                    <div className="mb-2 text-[11px] font-medium text-zinc-300">+ Thêm biến thể mới</div>
                    <div className="grid gap-2 sm:grid-cols-6">
                      <input
                        value={newVarSku}
                        onChange={(e) => setNewVarSku(e.target.value)}
                        placeholder="SKU"
                        className="input-dark mono !py-1.5 !text-xs"
                      />
                      <input
                        value={newVarName}
                        onChange={(e) => setNewVarName(e.target.value)}
                        placeholder="Tên gói (vd: 12 Tháng)"
                        className="input-dark !py-1.5 !text-xs sm:col-span-2"
                      />
                      <input
                        type="number"
                        value={newVarPrice}
                        onChange={(e) => setNewVarPrice(Number(e.target.value))}
                        placeholder="Bán"
                        title="Giá bán (Xu)"
                        className="input-dark mono !py-1.5 !text-xs"
                      />
                      <input
                        type="number"
                        value={newVarCost}
                        onChange={(e) => setNewVarCost(Number(e.target.value))}
                        placeholder="Vốn"
                        title="Giá vốn (Xu)"
                        className="input-dark mono !py-1.5 !text-xs"
                      />
                      <button
                        type="button"
                        disabled={addingVar}
                        onClick={handleAddVariant}
                        className="btn-secondary !py-1.5 !text-xs"
                      >
                        {addingVar ? "..." : "Thêm"}
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        value={newVarCompareAt}
                        onChange={(e) => setNewVarCompareAt(e.target.value)}
                        placeholder="Giá gốc gạch bỏ (Xu)"
                        className="input-dark mono !py-1.5 !text-[11px]"
                      />
                      <input
                        type="number"
                        value={newVarMonths}
                        onChange={(e) => setNewVarMonths(Number(e.target.value))}
                        placeholder="Số tháng"
                        className="input-dark mono !py-1.5 !text-[11px]"
                      />
                      <input
                        type="number"
                        value={newVarWarranty}
                        onChange={(e) => setNewVarWarranty(Number(e.target.value))}
                        placeholder="Bảo hành (ngày)"
                        className="input-dark mono !py-1.5 !text-[11px]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>
          </form>

          {/* Right: Live Card Preview */}
          <aside className="hidden lg:block">
            <div className="sticky top-0 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Xem trước thẻ sản phẩm
              </div>
              <div className="surface-card overflow-hidden rounded-2xl">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#141418]">
                  {thumbnailUrl ? (
                    <img
                      src={thumbnailUrl}
                      alt={name || "Preview"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-500">
                      <ImageIcon className="h-7 w-7" />
                      <span className="text-[11px]">Chưa có ảnh bìa 16:10</span>
                    </div>
                  )}
                  {badge && (
                    <span className="absolute left-3 top-3 rounded-md border border-white/15 bg-zinc-950/80 px-2 py-0.5 text-[10px] font-medium text-zinc-100 backdrop-blur-sm">
                      {badge}
                    </span>
                  )}
                  {previewDiscount > 0 && (
                    <span className="absolute right-3 top-3 rounded-md border border-emerald-500/30 bg-emerald-500/90 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-950">
                      -{previewDiscount}%
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <div className="text-[11px] font-medium text-zinc-400">{catName}</div>
                  <div className="mt-1 text-sm font-semibold leading-snug text-zinc-50">
                    {name || "Tên sản phẩm"}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                    {shortDesc || "Mô tả ngắn sẽ xuất hiện tại đây."}
                  </p>
                  <div className="mt-4 flex items-baseline justify-between border-t border-white/[0.06] pt-3">
                    <div>
                      <span className="text-base font-semibold text-zinc-50">
                        {formatVndFromXu(previewPrice || 0)}
                      </span>
                      {previewCompare && previewCompare > previewPrice && (
                        <span className="ml-2 text-xs text-zinc-500 line-through">
                          {formatVndFromXu(previewCompare)}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-emerald-400">Xem gói →</span>
                  </div>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-500">
                Mẹo: Ảnh Dark Tech tỉ lệ 16:10 giúp thẻ đồng bộ với nền{" "}
                <code className="mono text-zinc-400">#09090B</code> mà không bị cắt góc.
              </p>
            </div>
          </aside>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] bg-[#09090B] px-5 py-3.5 sm:px-6">
          <button type="button" onClick={onClose} className="btn-secondary">
            Đóng
          </button>
          <button
            form="product-editor-form"
            type="submit"
            disabled={saving || uploading}
            className="btn-primary"
          >
            <Save className="h-4 w-4" />
            {saving ? "Đang lưu..." : isEditing ? "Lưu thông tin sản phẩm" : "Tạo sản phẩm"}
          </button>
        </div>
      </div>
    </div>
  )
}

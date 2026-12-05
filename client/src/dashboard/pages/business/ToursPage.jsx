// Tours module: create, edit and archive tour packages.
// New and edited packages wait for admin approval before travellers can see them.

import { useState } from 'react'
import { api, formatRupees } from '../../../lib/api.js'
import { ConfirmDialog, DataTable, EmptyState, Field, Modal, PageHeader, Panel, QueryState, StatusBadge, useToast } from '../../components/ui.jsx'
import { errorMessage, field, listFrom, paisaToRupees, rupeesToPaisa, useApiData } from '../../lib.js'

const PACKAGE_TYPES = ['Cultural', 'Adventure', 'Pilgrimage', 'Wildlife', 'Family', 'Honeymoon']
const EMPTY_PACKAGE = { name: '', type: 'Cultural', days: 5, nights: 4, route: '', includes: '', price: '', image: '' }

export default function ToursPage() {
  const query = useApiData('/company/packages')
  const showToast = useToast()
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [isSaving, setIsSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const packages = listFrom(query.data, 'packages')

  function openNew() {
    setErrors({})
    setForm({ ...EMPTY_PACKAGE })
  }

  function openEdit(item) {
    setErrors({})
    let includes = item.includes || []
    if (Array.isArray(includes)) {
      includes = includes.join(', ')
    }
    setForm({
      id: item.id,
      name: item.name,
      type: item.type,
      days: item.days,
      nights: item.nights,
      route: item.route,
      includes,
      price: paisaToRupees(field(item, 'pricePaisa')),
      image: item.image || '',
    })
  }

  function update(name, value) {
    setForm({ ...form, [name]: value })
  }

  async function save(event) {
    event.preventDefault()
    setIsSaving(true)
    setErrors({})
    const includes = []
    for (const part of form.includes.split(',')) {
      if (part.trim()) {
        includes.push(part.trim())
      }
    }
    const body = {
      name: form.name.trim(),
      type: form.type,
      days: Number(form.days),
      nights: Number(form.nights),
      route: form.route.trim(),
      includes,
      pricePaisa: rupeesToPaisa(form.price),
    }
    if (form.image.trim()) {
      body.image = form.image.trim()
    }
    try {
      if (form.id) {
        await api('/company/packages/' + form.id, { method: 'PATCH', body })
      } else {
        await api('/company/packages', { method: 'POST', body })
      }
      showToast('Package saved and sent for approval.', 'success')
      setForm(null)
      query.reload()
    } catch (error) {
      setErrors(error.fields || {})
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsSaving(false)
    }
  }

  async function confirmDelete() {
    setIsDeleting(true)
    try {
      await api('/company/packages/' + deleteTarget.id, { method: 'DELETE' })
      showToast('Package removed.', 'success')
      setDeleteTarget(null)
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsDeleting(false)
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'Package',
      primary: true,
      render: (item) => (
        <div>
          <p className="dcell__title">{item.name}</p>
          <p className="dcell__meta">{item.route}</p>
        </div>
      ),
    },
    { key: 'type', label: 'Type' },
    { key: 'length', label: 'Length', render: (item) => item.days + 'D / ' + item.nights + 'N' },
    { key: 'price', label: 'Price', align: 'right', render: (item) => formatRupees(field(item, 'pricePaisa')) },
    { key: 'status', label: 'Status', render: (item) => <StatusBadge status={item.status} label={item.status === 'pending' ? 'Pending Review' : undefined} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      actions: true,
      render: (item) => (
        <div className="dactions">
          <button type="button" className="dbtn dbtn--ghost dbtn--sm" onClick={() => openEdit(item)}>
            Edit
          </button>
          <button type="button" className="dbtn dbtn--ghost dbtn--sm dbtn--danger-text" onClick={() => setDeleteTarget(item)}>
            Remove
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="dpage">
      <PageHeader
        title="Tours"
        description="Tour packages are reviewed by SubhaYatri before they are listed."
        actions={
          <button type="button" className="dbtn dbtn--dark" onClick={openNew}>
            New Package
          </button>
        }
      />
      <Panel className="dpanel--flush">
        <QueryState query={query}>
          {packages.length === 0 ? (
            <EmptyState icon="tours" title="No Packages Yet" body="Create your first tour package. It goes live after approval." />
          ) : (
            <DataTable columns={columns} rows={packages} />
          )}
        </QueryState>
      </Panel>

      <Modal
        isOpen={Boolean(form)}
        title={form && form.id ? 'Edit Package' : 'New Package'}
        onClose={() => setForm(null)}
        size="wide"
        footer={
          <>
            <button type="button" className="dbtn dbtn--ghost" onClick={() => setForm(null)}>
              Cancel
            </button>
            <button type="submit" form="package-form" className="dbtn dbtn--dark" disabled={isSaving}>
              {isSaving ? 'Saving…' : 'Save And Submit'}
            </button>
          </>
        }
      >
        {form && (
          <form id="package-form" className="dform" onSubmit={save}>
            <Field label="Package Name" error={errors.name}>
              <input className="dinput" value={form.name} onChange={(event) => update('name', event.target.value)} required maxLength={120} />
            </Field>
            <div className="dform__row">
              <Field label="Type" error={errors.type}>
                <select className="dinput" value={form.type} onChange={(event) => update('type', event.target.value)}>
                  {PACKAGE_TYPES.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </Field>
              <Field label="Price Per Person (Rs)" error={errors.pricePaisa}>
                <input className="dinput" type="number" min="0" step="100" value={form.price} onChange={(event) => update('price', event.target.value)} required />
              </Field>
            </div>
            <div className="dform__row">
              <Field label="Days" error={errors.days}>
                <input className="dinput" type="number" min="1" value={form.days} onChange={(event) => update('days', event.target.value)} required />
              </Field>
              <Field label="Nights" error={errors.nights}>
                <input className="dinput" type="number" min="0" value={form.nights} onChange={(event) => update('nights', event.target.value)} required />
              </Field>
            </div>
            <Field label="Route" hint="For example: Kathmandu – Pokhara – Chitwan" error={errors.route}>
              <input className="dinput" value={form.route} onChange={(event) => update('route', event.target.value)} required />
            </Field>
            <Field label="Includes" hint="Separate items with commas" error={errors.includes}>
              <input className="dinput" value={form.includes} onChange={(event) => update('includes', event.target.value)} />
            </Field>
            <Field label="Image URL (optional)" error={errors.image}>
              <input className="dinput" value={form.image} onChange={(event) => update('image', event.target.value)} />
            </Field>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Remove This Package?"
        body="It will no longer be shown to travellers. Existing bookings are not affected."
        confirmLabel="Remove Package"
        tone="danger"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

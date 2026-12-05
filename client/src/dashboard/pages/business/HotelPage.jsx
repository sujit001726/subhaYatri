// Hotel module: properties (each approved by admin) and the rooms inside each property.
// Select a property to manage its rooms, prices and capacity.

import { useState } from 'react'
import { api, formatRupees } from '../../../lib/api.js'
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Panel,
  QueryState,
  Skeleton,
  StatusBadge,
  useToast,
} from '../../components/ui.jsx'
import { errorMessage, field, firstOf, listFrom, paisaToRupees, rupeesToPaisa, useApiData } from '../../lib.js'

const HOTEL_TYPES = ['Hotel', 'Lodge', 'Teahouse', 'Resort', 'Homestay', 'Boutique']
const EMPTY_HOTEL = { name: '', type: 'Hotel', town: '', district: '', altitude: '', features: '', price: '', image: '', description: '' }
const EMPTY_ROOM = { name: '', capacity: 2, quantity: 1, price: '', features: '' }

function splitList(text) {
  const items = []
  for (const part of String(text || '').split(',')) {
    if (part.trim()) {
      items.push(part.trim())
    }
  }
  return items
}

function joinList(items) {
  if (Array.isArray(items)) {
    return items.join(', ')
  }
  return items || ''
}

function hotelPrice(hotel) {
  return firstOf(hotel, ['pricePerNightPaisa', 'pricePaisa'])
}

function roomPrice(room) {
  return firstOf(room, ['pricePerNightPaisa', 'pricePaisa'])
}

// ---------- Rooms of one property ----------
function Rooms({ hotel }) {
  const query = useApiData('/company/hotels/' + hotel.id + '/rooms')
  const showToast = useToast()
  const [form, setForm] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const rooms = listFrom(query.data, 'rooms')

  function openEdit(room) {
    setForm({
      id: room.id,
      name: room.name,
      capacity: room.capacity,
      quantity: room.quantity,
      price: paisaToRupees(roomPrice(room)),
      features: joinList(room.features),
    })
  }

  function update(name, value) {
    setForm({ ...form, [name]: value })
  }

  async function save(event) {
    event.preventDefault()
    setIsSaving(true)
    const body = {
      name: form.name.trim(),
      capacity: Number(form.capacity),
      quantity: Number(form.quantity),
      pricePaisa: rupeesToPaisa(form.price),
      features: splitList(form.features),
    }
    const basePath = '/company/hotels/' + hotel.id + '/rooms'
    try {
      if (form.id) {
        await api(basePath + '/' + form.id, { method: 'PATCH', body })
      } else {
        await api(basePath, { method: 'POST', body })
      }
      showToast('Room saved.', 'success')
      setForm(null)
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsSaving(false)
    }
  }

  async function confirmDelete() {
    setIsDeleting(true)
    try {
      await api('/company/hotels/' + hotel.id + '/rooms/' + deleteTarget.id, { method: 'DELETE' })
      showToast('Room removed.', 'success')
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
      label: 'Room',
      primary: true,
      render: (room) => (
        <div>
          <p className="dcell__title">{room.name}</p>
          <p className="dcell__meta">{joinList(room.features)}</p>
        </div>
      ),
    },
    { key: 'capacity', label: 'Sleeps', align: 'right' },
    { key: 'quantity', label: 'Rooms', align: 'right' },
    { key: 'price', label: 'Per Night', align: 'right', render: (room) => formatRupees(roomPrice(room)) },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      actions: true,
      render: (room) => (
        <div className="dactions">
          <button type="button" className="dbtn dbtn--ghost dbtn--sm" onClick={() => openEdit(room)}>
            Edit
          </button>
          <button type="button" className="dbtn dbtn--ghost dbtn--sm dbtn--danger-text" onClick={() => setDeleteTarget(room)}>
            Remove
          </button>
        </div>
      ),
    },
  ]

  return (
    <Panel
      title={'Rooms At ' + hotel.name}
      className="dpanel--flush"
      action={
        <button type="button" className="dbtn dbtn--dark dbtn--sm" onClick={() => setForm({ ...EMPTY_ROOM })}>
          Add Room
        </button>
      }
    >
      <QueryState query={query}>
        {rooms.length === 0 ? (
          <EmptyState icon="hotel" title="No Rooms Yet" body="Add room types with capacity, count and nightly price." />
        ) : (
          <DataTable columns={columns} rows={rooms} />
        )}
      </QueryState>

      <Modal
        isOpen={Boolean(form)}
        title={form && form.id ? 'Edit Room' : 'Add Room'}
        onClose={() => setForm(null)}
        footer={
          <>
            <button type="button" className="dbtn dbtn--ghost" onClick={() => setForm(null)}>
              Cancel
            </button>
            <button type="submit" form="room-form" className="dbtn dbtn--dark" disabled={isSaving}>
              {isSaving ? 'Saving…' : 'Save Room'}
            </button>
          </>
        }
      >
        {form && (
          <form id="room-form" className="dform" onSubmit={save}>
            <Field label="Room Name">
              <input className="dinput" value={form.name} onChange={(event) => update('name', event.target.value)} required placeholder="Deluxe Mountain View" />
            </Field>
            <div className="dform__row dform__row--three">
              <Field label="Sleeps">
                <input className="dinput" type="number" min="1" value={form.capacity} onChange={(event) => update('capacity', event.target.value)} required />
              </Field>
              <Field label="Rooms">
                <input className="dinput" type="number" min="0" value={form.quantity} onChange={(event) => update('quantity', event.target.value)} required />
              </Field>
              <Field label="Per Night (Rs)">
                <input className="dinput" type="number" min="0" step="100" value={form.price} onChange={(event) => update('price', event.target.value)} required />
              </Field>
            </div>
            <Field label="Features" hint="Separate with commas, for example: Heater, Attached bath">
              <input className="dinput" value={form.features} onChange={(event) => update('features', event.target.value)} />
            </Field>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Remove This Room?"
        body="Travellers will no longer be able to book it."
        confirmLabel="Remove Room"
        tone="danger"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Panel>
  )
}

// ---------- Properties ----------
export default function HotelPage() {
  const query = useApiData('/company/hotels')
  const showToast = useToast()
  const [selectedId, setSelectedId] = useState(null)
  const [form, setForm] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const hotels = listFrom(query.data, 'hotels')

  let selected = null
  for (const hotel of hotels) {
    if (hotel.id === selectedId) {
      selected = hotel
    }
  }
  if (!selected && hotels.length > 0) {
    selected = hotels[0]
  }

  function openEdit(hotel) {
    setForm({
      id: hotel.id,
      name: hotel.name,
      type: hotel.type,
      town: hotel.town,
      district: hotel.district,
      altitude: firstOf(hotel, ['altitudeM', 'altitude']) || '',
      features: joinList(hotel.features),
      price: paisaToRupees(hotelPrice(hotel)),
      image: hotel.image || '',
      description: hotel.description || '',
    })
  }

  function update(name, value) {
    setForm({ ...form, [name]: value })
  }

  async function save(event) {
    event.preventDefault()
    setIsSaving(true)
    const body = {
      name: form.name.trim(),
      type: form.type,
      town: form.town.trim(),
      district: form.district.trim(),
      features: splitList(form.features),
      pricePaisa: rupeesToPaisa(form.price),
      description: form.description.trim(),
    }
    if (form.altitude) {
      body.altitudeM = Number(form.altitude)
    }
    if (form.image.trim()) {
      body.image = form.image.trim()
    }
    try {
      if (form.id) {
        await api('/company/hotels/' + form.id, { method: 'PATCH', body })
      } else {
        await api('/company/hotels', { method: 'POST', body })
      }
      showToast('Property saved and sent for approval.', 'success')
      setForm(null)
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="dpage">
      <PageHeader
        title="Hotel"
        description="Properties are reviewed by SubhaYatri before they are listed."
        actions={
          <button type="button" className="dbtn dbtn--dark" onClick={() => setForm({ ...EMPTY_HOTEL })}>
            New Property
          </button>
        }
      />

      <QueryState query={query} skeleton={<Skeleton rows={2} height={96} />}>
        {hotels.length === 0 ? (
          <div className="dpanel">
            <EmptyState icon="hotel" title="No Properties Yet" body="Add your first property, then its rooms." />
          </div>
        ) : (
          <>
            <div className="dprops">
              {hotels.map((hotel) => (
                <article key={hotel.id} className={selected && selected.id === hotel.id ? 'dprop is-active' : 'dprop'}>
                  <button type="button" className="dprop__select" onClick={() => setSelectedId(hotel.id)}>
                    <span className="dprop__top">
                      <span className="dprop__name">{hotel.name}</span>
                      <StatusBadge status={hotel.status} label={hotel.status === 'pending' ? 'Pending Review' : undefined} />
                    </span>
                    <span className="dprop__meta">
                      {hotel.type} · {hotel.town}, {hotel.district}
                    </span>
                    <span className="dprop__price">From {formatRupees(hotelPrice(hotel))} / night</span>
                  </button>
                  <button type="button" className="dlink dprop__edit" onClick={() => openEdit(hotel)}>
                    Edit Details
                  </button>
                </article>
              ))}
            </div>
            {selected && <Rooms key={selected.id} hotel={selected} />}
          </>
        )}
      </QueryState>

      <Modal
        isOpen={Boolean(form)}
        title={form && form.id ? 'Edit Property' : 'New Property'}
        onClose={() => setForm(null)}
        size="wide"
        footer={
          <>
            <button type="button" className="dbtn dbtn--ghost" onClick={() => setForm(null)}>
              Cancel
            </button>
            <button type="submit" form="hotel-form" className="dbtn dbtn--dark" disabled={isSaving}>
              {isSaving ? 'Saving…' : 'Save Property'}
            </button>
          </>
        }
      >
        {form && (
          <form id="hotel-form" className="dform" onSubmit={save}>
            <div className="dform__row">
              <Field label="Property Name">
                <input className="dinput" value={form.name} onChange={(event) => update('name', event.target.value)} required />
              </Field>
              <Field label="Type">
                <select className="dinput" value={form.type} onChange={(event) => update('type', event.target.value)}>
                  {HOTEL_TYPES.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="dform__row dform__row--three">
              <Field label="Town">
                <input className="dinput" value={form.town} onChange={(event) => update('town', event.target.value)} required />
              </Field>
              <Field label="District">
                <input className="dinput" value={form.district} onChange={(event) => update('district', event.target.value)} required />
              </Field>
              <Field label="Altitude (m)">
                <input className="dinput" type="number" min="0" max="9000" value={form.altitude} onChange={(event) => update('altitude', event.target.value)} />
              </Field>
            </div>
            <div className="dform__row">
              <Field label="Starting Price Per Night (Rs)">
                <input className="dinput" type="number" min="0" step="100" value={form.price} onChange={(event) => update('price', event.target.value)} required />
              </Field>
              <Field label="Image URL (optional)">
                <input className="dinput" value={form.image} onChange={(event) => update('image', event.target.value)} />
              </Field>
            </div>
            <Field label="Features" hint="Separate with commas, for example: Wi-Fi, Hot shower, Mountain view">
              <input className="dinput" value={form.features} onChange={(event) => update('features', event.target.value)} />
            </Field>
            <Field label="Description">
              <textarea className="dinput dinput--area" rows={4} value={form.description} onChange={(event) => update('description', event.target.value)} />
            </Field>
          </form>
        )}
      </Modal>
    </div>
  )
}

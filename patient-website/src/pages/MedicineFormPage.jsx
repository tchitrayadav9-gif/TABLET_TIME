import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Upload, Plus, Trash2, Save, Image as ImageIcon } from 'lucide-react';
import api from '../api/axios';

const MEAL_PRESET_TIMES = {
  breakfast: '08:00',
  lunch: '13:00',
  dinner: '20:00',
  custom: '09:00',
};

const WEEKDAYS = [
  { val: 0, label: 'Sun' },
  { val: 1, label: 'Mon' },
  { val: 2, label: 'Tue' },
  { val: 3, label: 'Wed' },
  { val: 4, label: 'Thu' },
  { val: 5, label: 'Fri' },
  { val: 6, label: 'Sat' },
];

export function MedicineFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imagePublicId, setImagePublicId] = useState('');
  const [dosage, setDosage] = useState('');
  const [quantityPerDose, setQuantityPerDose] = useState('1');
  const [unit, setUnit] = useState('tablet');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [frequency, setFrequency] = useState('once_daily');
  const [daysOfWeek, setDaysOfWeek] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [schedules, setSchedules] = useState([
    { mealCategory: 'breakfast', foodTiming: 'after_food', time: '08:00', label: '' },
  ]);
  const [totalStock, setTotalStock] = useState('30');
  const [remainingStock, setRemainingStock] = useState('30');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');

  const [loading, setLoading] = useState(isEdit);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    api
      .get(`/patient/medicines/${id}`)
      .then((res) => {
        const m = res.data.data.medicine;
        setName(m.name || '');
        setImageUrl(m.imageUrl || '');
        setImagePublicId(m.imagePublicId || '');
        setDosage(m.dosage || '');
        setQuantityPerDose(String(m.quantityPerDose ?? 1));
        setUnit(m.unit || 'tablet');
        setDescription(m.description || '');
        setStartDate(m.startDate ? new Date(m.startDate).toISOString().slice(0, 10) : '');
        setEndDate(m.endDate ? new Date(m.endDate).toISOString().slice(0, 10) : '');
        setFrequency(m.frequency || 'once_daily');
        setDaysOfWeek(m.daysOfWeek || [0, 1, 2, 3, 4, 5, 6]);
        setSchedules(
          m.schedules?.length
            ? m.schedules
            : [{ mealCategory: 'breakfast', foodTiming: 'after_food', time: '08:00', label: '' }]
        );
        setTotalStock(String(m.totalStock ?? 0));
        setRemainingStock(String(m.remainingStock ?? 0));
        setLowStockThreshold(String(m.lowStockThreshold ?? 5));
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load medicine.'))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post('/patient/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImageUrl(res.data.data.imageUrl);
      setImagePublicId(res.data.data.imagePublicId);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Cloudinary upload failed. Verify Cloudinary credentials in backend/.env or paste an image URL.'
      );
    } finally {
      setUploading(false);
    }
  };

  const updateScheduleSlot = (index, field, value) => {
    setSchedules((prev) =>
      prev.map((slot, idx) => {
        if (idx !== index) return slot;
        if (field === 'mealCategory') {
          return {
            ...slot,
            mealCategory: value,
            time: MEAL_PRESET_TIMES[value] || slot.time,
          };
        }
        return { ...slot, [field]: value };
      })
    );
  };

  const addScheduleSlot = () => {
    setSchedules((prev) => [
      ...prev,
      { mealCategory: 'dinner', foodTiming: 'after_food', time: '20:00', label: '' },
    ]);
  };

  const removeScheduleSlot = (index) => {
    if (schedules.length <= 1) return;
    setSchedules((prev) => prev.filter((_, idx) => idx !== index));
  };

  const toggleDay = (dayVal) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayVal) ? prev.filter((d) => d !== dayVal) : [...prev, dayVal].sort()
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        name,
        imageUrl,
        imagePublicId,
        dosage,
        quantityPerDose: Number(quantityPerDose),
        unit,
        description,
        startDate,
        endDate: endDate || null,
        frequency,
        daysOfWeek,
        schedules,
        totalStock: Number(totalStock),
        remainingStock: Number(remainingStock),
        lowStockThreshold: Number(lowStockThreshold),
      };

      if (isEdit) {
        await api.put(`/patient/medicines/${id}`, payload);
      } else {
        await api.post('/patient/medicines', payload);
      }
      navigate('/medicines');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save medicine.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {isEdit ? 'Edit Medicine' : 'Add New Medicine'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Configure dosage, meal timing, exact reminder time, and tablet stock.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Basic Info & Image */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">1. Medicine Details & Image</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Medicine Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Metformin"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Dosage *</label>
              <input
                type="text"
                required
                placeholder="e.g. 500 mg"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Quantity per Dose *
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.25"
                  min="0.25"
                  required
                  value={quantityPerDose}
                  onChange={(e) => setQuantityPerDose(e.target.value)}
                  className="h-11 w-28 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
                >
                  <option value="tablet">tablet(s)</option>
                  <option value="capsule">capsule(s)</option>
                  <option value="ml">ml</option>
                  <option value="drops">drop(s)</option>
                  <option value="puff">puff(s)</option>
                  <option value="unit">unit(s)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Medicine Image (Cloudinary)
              </label>
              <div className="flex items-center gap-3">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Medicine preview"
                    className="h-11 w-11 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="h-11 w-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                )}
                <label className="flex-1 h-11 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 px-3 flex items-center justify-center gap-2 text-xs font-semibold text-emerald-700 cursor-pointer">
                  <Upload className="h-4 w-4" />
                  {uploading ? 'Uploading...' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Image URL (optional fallback)
            </label>
            <input
              type="url"
              placeholder="https://..."
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Description / Doctor Instructions
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Take with a full glass of water"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
        </section>

        {/* Dates & Frequency */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">2. Duration & Frequency</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                End Date (Optional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Frequency *</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
              >
                <option value="once_daily">Once Daily</option>
                <option value="twice_daily">Twice Daily</option>
                <option value="thrice_daily">Thrice Daily</option>
                <option value="weekly">Weekly</option>
                <option value="custom">Custom</option>
                <option value="as_needed">As Needed</option>
              </select>
            </div>
          </div>

          {frequency === 'weekly' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-2">
                Select Days of Week
              </label>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((d) => (
                  <button
                    key={d.val}
                    type="button"
                    onClick={() => toggleDay(d.val)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      daysOfWeek.includes(d.val)
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Medicine Timing */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">3. Medicine Timing</h2>
              <p className="text-xs text-slate-500">
                Choose Breakfast, Lunch, Dinner, or Custom timing with exact reminder times.
              </p>
            </div>
            <button
              type="button"
              onClick={addScheduleSlot}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold hover:bg-sky-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Slot
            </button>
          </div>

          <div className="space-y-3">
            {schedules.map((slot, index) => (
              <div
                key={index}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 items-end"
              >
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Meal Category
                  </label>
                  <select
                    value={slot.mealCategory}
                    onChange={(e) => updateScheduleSlot(index, 'mealCategory', e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Food Timing
                  </label>
                  <select
                    value={slot.foodTiming}
                    onChange={(e) => updateScheduleSlot(index, 'foodTiming', e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="before_food">Before food</option>
                    <option value="after_food">After food</option>
                    <option value="with_food">With food</option>
                    <option value="anytime">Anytime</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Reminder Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={slot.time}
                    onChange={(e) => updateScheduleSlot(index, 'time', e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>

                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    disabled={schedules.length <= 1}
                    onClick={() => removeScheduleSlot(index)}
                    className="h-10 w-10 rounded-xl border border-slate-200 bg-white text-rose-600 hover:bg-rose-50 flex items-center justify-center disabled:opacity-40"
                    aria-label="Remove timing slot"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Stock */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">4. Medicine Stock</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Total Stock *</label>
              <input
                type="number"
                min="0"
                step="0.5"
                required
                value={totalStock}
                onChange={(e) => {
                  setTotalStock(e.target.value);
                  if (!isEdit) setRemainingStock(e.target.value);
                }}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Remaining Stock *
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                required
                value={remainingStock}
                onChange={(e) => setRemainingStock(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Low-Stock Alert At
              </label>
              <input
                type="number"
                min="0"
                required
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm"
              />
            </div>
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/medicines')}
            className="h-11 px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || uploading}
            className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2 shadow-sm disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {submitting ? 'Saving...' : isEdit ? 'Update Medicine' : 'Save Medicine'}
          </button>
        </div>
      </form>
    </div>
  );
}

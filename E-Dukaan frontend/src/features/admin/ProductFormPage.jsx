import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { Button, ErrorState, Field, FormError, PageLoader } from '../../components/ui';
import { getErrorMessage, setFormErrors } from '../../lib/errors';
import { imageAt } from '../catalog/ProductCard';
import { useCategoriesQuery } from '../catalog/catalogApi';
import { useAdminProductQuery, useSaveProductMutation, useUploadImageMutation } from './adminApi';
import { AdminHeader, Panel } from './parts';

const NEW_CATEGORY = 'new';
const MAX_IMAGES = 9;
const required = (label) => ({ required: `${label} is required` });
const number = (label) => ({ ...required(label), valueAsNumber: true });
const toSlug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

const Images = ({ images, onChange, error }) => {
  const [uploadImage, { isLoading }] = useUploadImageMutation();
  const upload = async (event) => {
    const files = [...event.target.files].slice(0, MAX_IMAGES - images.length);
    event.target.value = '';
    const added = [];
    try {
      for (const file of files) added.push((await uploadImage(file).unwrap()).url);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
    onChange([...images, ...added]);
  };
  return (
    <>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {images.map((image, index) => (
          <li key={image} className="relative aspect-3/4 overflow-hidden rounded-md bg-mist">
            <img src={imageAt(image, 400)} alt={`Photo ${index + 1}`} className="size-full object-cover object-top" />
            {index === 0 ? (
              <span className="absolute bottom-1 left-1 rounded-sm bg-ink px-2 py-0.5 text-xs font-semibold text-white">Main photo</span>
            ) : (
              <button type="button" className="absolute bottom-1 left-1 rounded-sm bg-white px-2 py-0.5 text-xs font-semibold" onClick={() => onChange([image, ...images.filter((item) => item !== image)])}>Make main</button>
            )}
            <button type="button" className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-white" onClick={() => onChange(images.filter((item) => item !== image))} aria-label={`Remove photo ${index + 1}`}><X className="size-4" aria-hidden="true" /></button>
          </li>
        ))}
        {images.length < MAX_IMAGES && (
          <li>
            <label className="grid aspect-3/4 place-items-center rounded-md border border-dashed border-ink/40 text-center text-sm font-semibold hover:border-ink has-focus-visible:outline-2">
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={upload} disabled={isLoading} />
              <span><ImagePlus className="mx-auto mb-1 size-6" aria-hidden="true" />{isLoading ? 'Uploading…' : 'Add photos'}</span>
            </label>
          </li>
        )}
      </ul>
      <p className={`mt-2 text-sm ${error ? 'text-brand-deep' : 'text-muted'}`}>{error ?? 'JPEG, PNG or WebP, up to 5 MB each.'}</p>
    </>
  );
};

const ProductForm = ({ product, categories }) => {
  const navigate = useNavigate();
  const [saveProduct] = useSaveProductMutation();
  const [images, setImages] = useState(product ? [product.imageUrl, ...(product.images ?? [])] : []);
  const { register, handleSubmit, control, watch, getValues, setError, formState } = useForm({
    defaultValues: {
      title: product?.title,
      description: product?.description,
      brand: product?.brand,
      color: product?.color,
      price: product?.price,
      discountedPrice: product?.discountedPrice,
      sizes: product?.sizes ?? ['S', 'M', 'L', 'XL'].map((name) => ({ name, quantity: 10 })),
      categoryId: product?.category?._id ?? '',
    },
  });
  const sizes = useFieldArray({ control, name: 'sizes' });
  const { errors } = formState;

  const submit = async ({ categoryId, newCategory, ...fields }) => {
    if (images.length === 0) return setError('imageUrl', { message: 'Add at least one photo' });
    const found = categories.find((category) => category._id === categoryId);
    const category = found
      ? { department: found.department, group: found.group, name: found.name }
      : { department: newCategory.department, group: 'Clothing', name: toSlug(newCategory.label), label: newCategory.label };
    try {
      await saveProduct({ id: product?._id, ...fields, category, imageUrl: images[0], images: images.slice(1) }).unwrap();
      toast.success('Product saved');
      navigate('/admin/products');
    } catch (error) {
      setFormErrors(error, setError);
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4 xl:grid-cols-[1fr_24rem]">
      <div className="grid h-fit gap-4">
        <Panel title="Details">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Title" className="sm:col-span-2" error={errors.title} {...register('title', required('Title'))} />
            <Field as="textarea" label="Description" className="sm:col-span-2" error={errors.description} {...register('description', required('Description'))} />
            <Field label="Brand" error={errors.brand} {...register('brand', required('Brand'))} />
            <Field label="Colour" error={errors.color} {...register('color', required('Colour'))} />
            <Field as="select" label="Category" error={errors.categoryId} {...register('categoryId', required('Category'))}>
              <option value="">Choose</option>
              {categories.map((category) => <option key={category._id} value={category._id}>{category.department}: {category.label}</option>)}
              <option value={NEW_CATEGORY}>New category…</option>
            </Field>
            {watch('categoryId') === NEW_CATEGORY && (
              <div className="grid grid-cols-2 gap-3">
                <Field as="select" label="For" {...register('newCategory.department')}>{['Women', 'Men', 'Kids'].map((name) => <option key={name}>{name}</option>)}</Field>
                <Field label="Name" placeholder="Sarees" error={errors.newCategory?.label} {...register('newCategory.label', { validate: (value) => Boolean(toSlug(value ?? '')) || 'Enter a name' })} />
              </div>
            )}
          </div>
        </Panel>
        <Panel title="Photos"><Images images={images} onChange={setImages} error={images.length === 0 ? errors.imageUrl?.message : undefined} /></Panel>
      </div>
      <div className="grid h-fit gap-4">
        <Panel title="Price">
          <div className="grid grid-cols-2 gap-4">
            <Field label="MRP (₹)" type="number" min="1" inputMode="numeric" error={errors.price} {...register('price', number('MRP'))} />
            <Field label="Selling price (₹)" type="number" min="1" inputMode="numeric" error={errors.discountedPrice} {...register('discountedPrice', { ...number('Selling price'), validate: (value) => value <= getValues('price') || 'Cannot be more than the MRP' })} />
          </div>
        </Panel>
        <Panel title="Sizes and stock">
          <ul className="grid gap-3">
            {sizes.fields.map((field, index) => (
              <li key={field.id} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
                <Field label="Size" error={errors.sizes?.[index]?.name} {...register(`sizes.${index}.name`, required('Size'))} />
                <Field label="In stock" type="number" min="0" inputMode="numeric" error={errors.sizes?.[index]?.quantity} {...register(`sizes.${index}.quantity`, { ...number('Stock'), min: { value: 0, message: 'Cannot be negative' } })} />
                <button type="button" className="mt-7 grid size-10 place-items-center rounded-md hover:bg-mist disabled:opacity-30" disabled={sizes.fields.length === 1} onClick={() => sizes.remove(index)} aria-label="Remove this size"><Trash2 className="size-4" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          {(errors.sizes?.message || errors.sizes?.root?.message) && <p className="mt-2 text-sm text-brand-deep">{errors.sizes.message || errors.sizes.root.message}</p>}
          <Button look="outline" size="sm" className="mt-4" onClick={() => sizes.append({ name: '', quantity: 0 })}><Plus className="size-4" aria-hidden="true" /> Add a size</Button>
        </Panel>
        <FormError error={errors.root} />
        <Button type="submit" loading={formState.isSubmitting}>Save product</Button>
      </div>
    </form>
  );
};

const ProductFormPage = () => {
  const { id } = useParams();
  const { data: product, error, refetch } = useAdminProductQuery(id, { skip: !id });
  const { data: categories } = useCategoriesQuery();
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if ((id && !product) || !categories) return <PageLoader />;
  return (
    <>
      <Link to="/admin/products" className="text-sm text-muted hover:underline">All products</Link>
      <AdminHeader title={product ? product.title : 'New product'}>{product && !product.archived && <Link to={`/products/${product._id}`} className="font-semibold underline underline-offset-4">See it in the shop</Link>}</AdminHeader>
      <ProductForm key={id} product={product} categories={categories} />
    </>
  );
};

export default ProductFormPage;

import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button, ButtonLink, Select } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import { formatPrice } from '../../lib/format';
import { imageAt } from '../catalog/ProductCard';
import { useAdminProductsQuery, useSetArchivedMutation } from './adminApi';
import { AdminHeader, ListTable, SearchBox, useListParams } from './parts';

const ProductsPage = () => {
  const [params, setParam] = useListParams();
  const query = useAdminProductsQuery(params);
  const [setArchived, { isLoading, originalArgs }] = useSetArchivedMutation();

  const toggle = async (product) => {
    try {
      await setArchived({ id: product._id, archived: !product.archived }).unwrap();
      toast.success(product.archived ? 'The product is back in the shop' : 'The product is hidden from the shop');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <>
      <AdminHeader title="Products"><ButtonLink to="/admin/products/new" size="sm"><Plus className="size-4" aria-hidden="true" /> New product</ButtonLink></AdminHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchBox value={params.search} onChange={(value) => setParam('search', value)} placeholder="Search name or brand" />
        <Select label="Visibility" value={params.archived ?? ''} onChange={(event) => setParam('archived', event.target.value)}><option value="">In the shop</option><option value="true">Hidden</option></Select>
        <Select label="Stock" value={params.stock ?? ''} onChange={(event) => setParam('stock', event.target.value)}><option value="">Any stock</option><option value="low">Running low</option></Select>
      </div>
      <ListTable query={query} columns={['Product', 'Category', 'Price', 'Stock', 'Sold', '']} empty="No products found." onPage={(page) => setParam('page', String(page))}>
        {(product) => (
          <tr key={product._id}>
            <td><div className="flex items-center gap-3"><img src={imageAt(product.imageUrl, 200)} alt="" className="h-14 w-11 shrink-0 rounded-sm object-cover object-top" /><div className="min-w-44"><Link to={`/admin/products/${product._id}`} className="line-clamp-2 font-semibold hover:underline">{product.title}</Link><p className="text-muted">{product.brand}</p></div></div></td>
            <td className="whitespace-nowrap">{product.category?.label ?? product.category?.name}</td>
            <td className="whitespace-nowrap tabular-nums">{formatPrice(product.discountedPrice)}</td>
            <td className="whitespace-nowrap tabular-nums">{product.sizes.map((size) => <span key={size.name} className={`mr-2 ${size.quantity <= 5 ? 'font-bold text-brand-deep' : ''}`}>{size.name} {size.quantity}</span>)}</td>
            <td className="tabular-nums">{product.sold ?? 0}</td>
            <td className="text-right"><Button look="outline" size="sm" loading={isLoading && originalArgs.id === product._id} onClick={() => toggle(product)}>{product.archived ? 'Show again' : 'Hide'}</Button></td>
          </tr>
        )}
      </ListTable>
    </>
  );
};

export default ProductsPage;

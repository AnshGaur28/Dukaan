import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageLoader } from '../../components/ui';
import { useTitle } from '../../lib/hooks';
import { useCheckPaymentMutation } from './orderApi';

const ATTEMPTS = 5;
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** Razorpay sends customers here. Only the API decides whether the order is paid. */
const PaymentReturnPage = () => {
  useTitle('Checking your payment');
  const { id } = useParams();
  const navigate = useNavigate();
  const [checkPayment] = useCheckPaymentMutation();
  const [isSlow, setSlow] = useState(false);

  useEffect(() => {
    let isActive = true;
    const check = async () => {
      let order;
      for (let attempt = 0; attempt < ATTEMPTS && isActive; attempt += 1) {
        if (attempt > 0) await wait(2000);
        ({ data: order } = await checkPayment(id));
        if (order && order.status !== 'PENDING_PAYMENT') break;
        if (isActive) setSlow(true);
      }
      if (isActive) navigate(`/orders/${id}`, { replace: true, state: { isNew: order?.status === 'PLACED' } });
    };
    check();
    return () => {
      isActive = false;
    };
  }, [id, checkPayment, navigate]);

  return (
    <div className="text-center">
      <PageLoader />
      <p className="text-lg font-semibold">Checking your payment</p>
      <p className="mt-1 min-h-6 text-muted">{isSlow && 'Your bank is taking a moment. Please keep this page open.'}</p>
    </div>
  );
};

export default PaymentReturnPage;

const { Router } = require('express');
const { z } = require('zod');
const { authenticate } = require('../../middleware/auth');
const { validate, idParams } = require('../../lib/validate');
const { email, name, password } = require('../auth/auth.schemas');
const userService = require('./user.service');

const router = Router();

const text = (label, max = 100) => z.string(`${label} is required`).trim().min(1, `${label} is required`).max(max);

const addressBody = z.object({
  firstname: text('First name'),
  lastname: text('Last name'),
  address: text('Address', 300),
  city: text('City'),
  state: text('State'),
  postalcode: z.string('PIN code is required').trim().regex(/^[1-9][0-9]{5}$/, 'Enter a 6 digit PIN code'),
  phone_no: z.string('Phone number is required').trim().regex(/^[6-9][0-9]{9}$/, 'Enter a 10 digit mobile number'),
});

router.use(authenticate);

router.get('/', (req, res) => res.json({ user: req.user.toProfile() }));

router.patch(
  '/',
  validate({ body: z.object({ firstName: name.optional(), lastName: z.string().trim().max(60).optional(), email: email.optional() }) }),
  async (req, res) => {
    const user = await userService.updateProfile(req.user, req.valid.body);
    res.json({ user: user.toProfile() });
  },
);

// People who signed up with Google or X have no password yet.
router.get('/password', async (req, res) => res.json({ isSet: await userService.hasPassword(req.user._id) }));

router.put(
  '/password',
  validate({ body: z.object({ currentPassword: z.string().max(72).optional(), newPassword: password }) }),
  async (req, res) => {
    await userService.changePassword(req.user, req.sessionId, req.valid.body);
    res.status(204).end();
  },
);

router.get('/addresses', async (req, res) => res.json(await userService.listAddresses(req.user._id)));

router.post('/addresses', validate({ body: addressBody }), async (req, res) => {
  res.status(201).json(await userService.addAddress(req.user._id, req.valid.body));
});

router.put('/addresses/:id', validate({ params: idParams, body: addressBody }), async (req, res) => {
  res.json(await userService.updateAddress(req.user._id, req.valid.params.id, req.valid.body));
});

router.delete('/addresses/:id', validate({ params: idParams }), async (req, res) => {
  await userService.removeAddress(req.user._id, req.valid.params.id);
  res.status(204).end();
});

router.get('/wishlist', async (req, res) => res.json(await userService.listWishlist(req.user)));

router.put('/wishlist/:id', validate({ params: idParams }), async (req, res) => {
  const user = await userService.setWishlisted(req.user, req.valid.params.id, true);
  res.json({ user: user.toProfile() });
});

router.delete('/wishlist/:id', validate({ params: idParams }), async (req, res) => {
  const user = await userService.setWishlisted(req.user, req.valid.params.id, false);
  res.json({ user: user.toProfile() });
});

module.exports = router;

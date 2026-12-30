const router = require('express').Router();
const { optionalAuth } = require('../middleware/auth');
const ctrl = require('../controllers/departmentController');

router.get('/', optionalAuth, ctrl.listDepartments);
router.get('/:id', optionalAuth, ctrl.getDepartment);

module.exports = router;

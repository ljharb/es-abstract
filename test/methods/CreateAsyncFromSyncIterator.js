'use strict';

var debug = require('object-inspect');
var forEach = require('for-each');
var keys = require('object-keys');

var esV = require('../helpers/v');
var makeAsyncFromSyncIterator = require('../helpers/makeAsyncFromSyncIterator');
var makeIteratorRecord = require('../helpers/makeIteratorRecord');
var testAsyncIterator = require('../helpers/testAsyncIterator');

module.exports = function (t, year, CreateAsyncFromSyncIterator) {
	t.ok(year >= 2018, 'ES2018+');

	forEach(esV.unknowns, function (nonIteratorRecord) {
		t['throws'](
			function () { CreateAsyncFromSyncIterator(nonIteratorRecord); },
			TypeError,
			debug(nonIteratorRecord) + ' is not an Iterator Record'
		);
	});

	t.test('with Promise support', { skip: typeof Promise === 'undefined' }, function (st) {
		var asyncIteratorRecord = makeAsyncFromSyncIterator(CreateAsyncFromSyncIterator, 5);

		st.deepEqual(
			keys(asyncIteratorRecord).sort(),
			['[[Iterator]]', '[[NextMethod]]', '[[Done]]'].sort(),
			'has expected Iterator Record fields'
		);
		st.equal(typeof asyncIteratorRecord['[[NextMethod]]'], 'function', '[[NextMethod]] is a function');
		st.equal(typeof asyncIteratorRecord['[[Done]]'], 'boolean', '[[Done]] is a boolean');

		var itNoThrow = asyncIteratorRecord['[[Iterator]]'];

		st.test('.next()', function (s2t) {
			var i = 0;
			var iterator = {
				next: function next(x) {
					try {
						return {
							done: i > 2,
							value: [i, arguments.length, x]
						};
					} finally {
						i += 1;
					}
				}
			};
			var syncIteratorRecord = makeIteratorRecord(iterator);

			var record = CreateAsyncFromSyncIterator(syncIteratorRecord);
			var it = record['[[Iterator]]'];
			var next = record['[[NextMethod]]'];

			s2t.test('no next arg', function (s3t) {
				return next.call(it).then(function (result) {
					s3t.deepEqual(
						result,
						{ value: [0, 0, undefined], done: false },
						'result is correct'
					);
				});
			});

			s2t.test('no next arg', function (s3t) {
				return next.call(it, 42).then(function (result) {
					s3t.deepEqual(
						result,
						{ value: [1, 1, 42], done: false },
						'result is correct'
					);
				});
			});

			s2t.end();
		});

		st.test('.throw()', function (s2t) {
			var asyncThrows = makeAsyncFromSyncIterator(
				CreateAsyncFromSyncIterator,
				5,
				function throws(x) {
					s2t.equal(x, arguments.length === 1 ? false : void undefined, '.throw() called with `false`, or nothing');

					throw true; // eslint-disable-line no-throw-literal
				}
			)['[[Iterator]]'];

			var asyncThrowReturnsNonObject = makeAsyncFromSyncIterator(
				CreateAsyncFromSyncIterator,
				5,
				function throws(x) {
					s2t.equal(x, arguments.length === 1 ? false : void undefined, '.throw() called with `false`, or nothing');
				}
			)['[[Iterator]]'];

			var asyncThrowReturnsObject = makeAsyncFromSyncIterator(
				CreateAsyncFromSyncIterator,
				5,
				function throws(x) {
					s2t.equal(x, arguments.length === 1 ? false : void undefined, '.throw() called with `false`, or nothing');

					return {
						done: true,
						value: Promise.resolve(42)
					};
				}
			)['[[Iterator]]'];

			return Promise.all([
				itNoThrow['throw']().then(s2t.fail, s2t.pass), // "pass", since it rejects with `undefined`
				itNoThrow['throw'](true).then(s2t.fail, s2t.ok), // "ok", since it rejects with `true`
				asyncThrows['throw']().then(s2t.fail, s2t.ok), // "ok", since it rejects with `true`
				asyncThrows['throw'](false).then(s2t.fail, s2t.ok), // "ok", since it rejects with `true`
				asyncThrowReturnsNonObject['throw']().then(s2t.fail, s2t.ok), // "ok", since it rejects with an error
				asyncThrowReturnsNonObject['throw'](false).then(s2t.fail, s2t.ok), // "ok", since it rejects with an error
				asyncThrowReturnsObject['throw']().then(function (x) { s2t.deepEqual(x, { done: true, value: 42 }); }),
				asyncThrowReturnsObject['throw'](false).then(function (x) { s2t.deepEqual(x, { done: true, value: 42 }); })
			]);
		});

		st.test('.return()', function (s2t) {
			var asyncThrows = makeAsyncFromSyncIterator(
				CreateAsyncFromSyncIterator,
				5,
				void undefined,
				function returns(x) {
					s2t.equal(x, arguments.length === 1 ? false : void undefined, '.throw() called with `false`, or nothing');

					throw true; // eslint-disable-line no-throw-literal
				}
			)['[[Iterator]]'];

			var asyncThrowReturnsNonObject = makeAsyncFromSyncIterator(
				CreateAsyncFromSyncIterator,
				5,
				void undefined,
				function returns(x) {
					s2t.equal(x, arguments.length === 1 ? false : void undefined, '.throw() called with `false`, or nothing');
				}
			)['[[Iterator]]'];

			var asyncThrowReturnsObject = makeAsyncFromSyncIterator(
				CreateAsyncFromSyncIterator,
				5,
				void undefined,
				function returns(x) {
					s2t.equal(x, arguments.length === 1 ? false : void undefined, '.throw() called with `false`, or nothing');

					return {
						done: true,
						value: Promise.resolve(42)
					};
				}
			)['[[Iterator]]'];

			return Promise.all([
				itNoThrow['return']().then(function (x) { s2t.deepEqual(x, { done: true, value: void undefined }); }),
				itNoThrow['return'](true).then(function (x) { s2t.deepEqual(x, { done: true, value: true }); }),
				asyncThrows['return']().then(s2t.fail, s2t.ok), // "ok", since it rejects with `true`
				asyncThrows['return'](false).then(s2t.fail, s2t.ok), // "ok", since it rejects with `true`
				asyncThrowReturnsNonObject['return']().then(s2t.fail, s2t.ok), // "ok", since it rejects with an error
				asyncThrowReturnsNonObject['return'](false).then(s2t.fail, s2t.ok), // "ok", since it rejects with an error
				asyncThrowReturnsObject['return']().then(function (x) { s2t.deepEqual(x, { done: true, value: 42 }); }),
				asyncThrowReturnsObject['return'](false).then(function (x) { s2t.deepEqual(x, { done: true, value: 42 }); })
			]);
		});

		st.test('rejected values', { skip: year < 2025 }, function (s2t) {
			var sentinel = { sentinel: true };
			var makeRejecting = function (method) {
				var state = { closed: 0 };
				var iterator = {
					next: function () { return { done: false, value: Promise.reject(sentinel) }; },
					'return': function () {
						state.closed += 1;
						return method === 'return' ? { done: false, value: Promise.reject(sentinel) } : {};
					},
					'throw': function () { return { done: false, value: Promise.reject(sentinel) }; }
				};
				state.iterator = CreateAsyncFromSyncIterator(makeIteratorRecord(iterator))['[[Iterator]]'];
				return state;
			};

			var viaNext = makeRejecting();
			var viaReturn = makeRejecting('return');
			var viaThrow = makeRejecting();

			return Promise.all([
				viaNext.iterator.next().then(s2t.fail, function (e) {
					s2t.equal(e, sentinel, '.next() rejects with the reason');
					s2t.equal(viaNext.closed, 1, '.next() closes the sync iterator');
				}),
				viaReturn.iterator['return']().then(s2t.fail, function (e) {
					s2t.equal(e, sentinel, '.return() rejects with the reason');
					s2t.equal(viaReturn.closed, 1, '.return() does not close the sync iterator again');
				}),
				viaThrow.iterator['throw']().then(s2t.fail, function (e) {
					s2t.equal(e, sentinel, '.throw() rejects with the reason');
					s2t.equal(viaThrow.closed, 1, '.throw() closes the sync iterator');
				})
			]);
		});

		st.test('.next() when the sync `next` throws', function (s2t) {
			var sentinel = { sentinel: true };
			var record = CreateAsyncFromSyncIterator(makeIteratorRecord({
				next: function () { throw sentinel; },
				'return': function () {
					s2t.fail('`return` is not called');
					return {};
				}
			}));

			return record['[[NextMethod]]'].call(record['[[Iterator]]']).then(s2t.fail, function (e) {
				s2t.equal(e, sentinel, 'rejects with the error');
			});
		});

		st.test('.throw() without a `throw` method', function (s2t) {
			var sentinel = { sentinel: true };
			var closed = 0;
			var it = CreateAsyncFromSyncIterator(makeIteratorRecord({
				next: function () {},
				'return': function () {
					closed += 1;
					return {};
				}
			}))['[[Iterator]]'];

			var returnThrows = CreateAsyncFromSyncIterator(makeIteratorRecord({
				next: function () {},
				'return': function () { throw sentinel; }
			}))['[[Iterator]]'];

			if (year < 2025) {
				return it['throw'](sentinel).then(s2t.fail, function (e) {
					s2t.equal(e, sentinel, 'rejects with the value');
					s2t.equal(closed, 0, 'does not close the sync iterator');
				});
			}

			return Promise.all([
				it['throw'](sentinel).then(s2t.fail, function (e) {
					s2t.ok(e instanceof TypeError, 'rejects with a TypeError');
					s2t.equal(closed, 1, 'closes the sync iterator');
				}),
				returnThrows['throw'](42).then(s2t.fail, function (e) {
					s2t.equal(e, sentinel, 'rejects with the error from closing');
				})
			]);
		});

		return testAsyncIterator(st, asyncIteratorRecord['[[Iterator]]'], [0, 1, 2, 3, 4]);
	});
};

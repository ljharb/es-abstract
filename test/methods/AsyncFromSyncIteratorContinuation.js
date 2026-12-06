'use strict';

var forEach = require('for-each');
var v = require('es-value-fixtures');
var debug = require('object-inspect');

var esV = require('../helpers/v');
var makeIteratorRecord = require('../helpers/makeIteratorRecord');

var makeCapability = function () {
	var capability = {};
	capability['[[Promise]]'] = new Promise(function (resolve, reject) {
		capability['[[Resolve]]'] = resolve;
		capability['[[Reject]]'] = reject;
	});
	return capability;
};

var makeClosableRecord = function (onReturn) {
	var iterator = {
		next: function () { return { done: true, value: void undefined }; },
		'return': function () {
			onReturn.apply(this, arguments);
			return {};
		}
	};
	return makeIteratorRecord(iterator);
};

module.exports = function (t, year, AsyncFromSyncIteratorContinuation) {
	t.ok(year >= 2019, 'ES2019+');

	forEach(v.primitives, function (primitive) {
		t['throws'](
			function () { AsyncFromSyncIteratorContinuation(primitive); },
			TypeError,
			debug(primitive) + ' is not an Object'
		);
	});

	if (year < 2025) {
		t['throws'](
			function () { AsyncFromSyncIteratorContinuation({}, null); },
			SyntaxError,
			'despite the spec supporting 2 args, AsyncFromSyncIteratorContinuation only takes 1'
		);

		// TODO: test directly, instead of only implicitly via CreateAsyncFromSyncIterator
		return;
	}

	t.test('argument validation', { skip: typeof Promise === 'undefined' }, function (st) {
		var record = makeIteratorRecord({ next: function () {} });

		forEach(esV.unknowns, function (nonCapability) {
			st['throws'](
				function () { AsyncFromSyncIteratorContinuation({}, nonCapability, record, true); },
				TypeError,
				debug(nonCapability) + ' is not a PromiseCapability Record'
			);
		});

		forEach(esV.unknowns, function (nonRecord) {
			st['throws'](
				function () { AsyncFromSyncIteratorContinuation({}, makeCapability(), nonRecord, true); },
				TypeError,
				debug(nonRecord) + ' is not an Iterator Record'
			);
		});

		forEach(v.nonBooleans, function (nonBoolean) {
			st['throws'](
				function () { AsyncFromSyncIteratorContinuation({}, makeCapability(), record, nonBoolean); },
				TypeError,
				debug(nonBoolean) + ' is not a Boolean'
			);
		});

		st.end();
	});

	t.test('with Promise support', { skip: typeof Promise === 'undefined' }, function (st) {
		var sentinel = { sentinel: true };

		st.test('unwraps the value', function (s2t) {
			var capability = makeCapability();
			var record = makeClosableRecord(s2t.fail);

			var result = AsyncFromSyncIteratorContinuation(
				{ done: false, value: Promise.resolve(42) },
				capability,
				record,
				true
			);
			s2t.equal(result, capability['[[Promise]]'], 'returns the promise from the capability');

			return result.then(function (iterResult) {
				s2t.deepEqual(iterResult, { value: 42, done: false }, 'fulfills with an unwrapped iterator result');
			});
		});

		st.test('rejects when reading `done` throws', function (s2t) {
			var result = {};
			Object.defineProperty(result, 'done', { get: function () { throw sentinel; } });

			return AsyncFromSyncIteratorContinuation(
				result,
				makeCapability(),
				makeClosableRecord(s2t.fail),
				true
			).then(s2t.fail, function (e) {
				s2t.equal(e, sentinel, 'rejects with the error');
			});
		});

		st.test('rejected value, closeOnRejection true', function (s2t) {
			var closed = 0;
			var record = makeClosableRecord(function () {
				closed += 1;
				s2t.equal(arguments.length, 0, '`return` is called with no arguments');
			});

			return AsyncFromSyncIteratorContinuation(
				{ done: false, value: Promise.reject(sentinel) },
				makeCapability(),
				record,
				true
			).then(s2t.fail, function (e) {
				s2t.equal(e, sentinel, 'rejects with the rejection reason');
				s2t.equal(closed, 1, 'the sync iterator is closed once');
			});
		});

		st.test('rejected value, closeOnRejection true, `return` throws', function (s2t) {
			var record = makeIteratorRecord({
				next: function () {},
				'return': function () { throw new EvalError('should not win'); }
			});

			return AsyncFromSyncIteratorContinuation(
				{ done: false, value: Promise.reject(sentinel) },
				makeCapability(),
				record,
				true
			).then(s2t.fail, function (e) {
				s2t.equal(e, sentinel, 'rejects with the original reason, not the `return` error');
			});
		});

		st.test('rejected value, closeOnRejection false', function (s2t) {
			return AsyncFromSyncIteratorContinuation(
				{ done: false, value: Promise.reject(sentinel) },
				makeCapability(),
				makeClosableRecord(s2t.fail),
				false
			).then(s2t.fail, function (e) {
				s2t.equal(e, sentinel, 'rejects without closing the iterator');
			});
		});

		st.test('rejected value, done true', function (s2t) {
			return AsyncFromSyncIteratorContinuation(
				{ done: true, value: Promise.reject(sentinel) },
				makeCapability(),
				makeClosableRecord(s2t.fail),
				true
			).then(s2t.fail, function (e) {
				s2t.equal(e, sentinel, 'rejects without closing a finished iterator');
			});
		});

		st.test('PromiseResolve throws, closeOnRejection true', function (s2t) {
			var closed = 0;
			var record = makeClosableRecord(function () { closed += 1; });
			var badPromise = Promise.resolve();
			Object.defineProperty(badPromise, 'constructor', { get: function () { throw sentinel; } });

			return AsyncFromSyncIteratorContinuation(
				{ done: false, value: badPromise },
				makeCapability(),
				record,
				true
			).then(s2t.fail, function (e) {
				s2t.equal(e, sentinel, 'rejects with the error');
				s2t.equal(closed, 1, 'the sync iterator is closed once');
			});
		});

		st.test('PromiseResolve throws, closeOnRejection false', function (s2t) {
			var badPromise = Promise.resolve();
			Object.defineProperty(badPromise, 'constructor', { get: function () { throw sentinel; } });

			return AsyncFromSyncIteratorContinuation(
				{ done: false, value: badPromise },
				makeCapability(),
				makeClosableRecord(s2t.fail),
				false
			).then(s2t.fail, function (e) {
				s2t.equal(e, sentinel, 'rejects without closing the iterator');
			});
		});

		st.end();
	});
};

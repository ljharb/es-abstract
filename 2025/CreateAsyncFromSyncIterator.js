'use strict';

var GetIntrinsic = require('get-intrinsic');

var $SyntaxError = require('es-errors/syntax');
var $TypeError = require('es-errors/type');
var isObject = require('es-object-atoms/isObject');
var $Promise = GetIntrinsic('%Promise%', true);

var AsyncFromSyncIteratorContinuation = require('./AsyncFromSyncIteratorContinuation');
var Call = require('./Call');
var CreateIteratorResultObject = require('./CreateIteratorResultObject');
var Get = require('./Get');
var GetMethod = require('./GetMethod');
var IteratorClose = require('./IteratorClose');
var IteratorNext = require('./IteratorNext');
var NormalCompletion = require('./NormalCompletion');
var OrdinaryObjectCreate = require('./OrdinaryObjectCreate');

var isIteratorRecord = require('../helpers/records/iterator-record');

var SLOT = require('internal-slot');

// ! NewPromiseCapability(%Promise%), without the IsConstructor check
var newPromiseCapability = function () {
	var capability = {};
	capability['[[Promise]]'] = new $Promise(function (resolve, reject) {
		capability['[[Resolve]]'] = resolve;
		capability['[[Reject]]'] = reject;
	});
	return capability;
};

var $AsyncFromSyncIteratorPrototype = GetIntrinsic('%AsyncFromSyncIteratorPrototype%', true) || {
	next: function next(value) {
		if (!$Promise) {
			throw new $SyntaxError('This environment does not support Promises.');
		}

		var O = this; // step 1

		SLOT.assert(O, '[[SyncIteratorRecord]]'); // step 2

		var promiseCapability = newPromiseCapability(); // step 3
		var syncIteratorRecord = SLOT.get(O, '[[SyncIteratorRecord]]'); // step 4
		var result;
		try {
			if (arguments.length > 0) {
				result = IteratorNext(syncIteratorRecord, value); // step 5.a
			} else { // step 6
				result = IteratorNext(syncIteratorRecord); // step 6.a
			}
		} catch (e) {
			Call(promiseCapability['[[Reject]]'], void undefined, [e]); // step 7
			return promiseCapability['[[Promise]]'];
		}
		return AsyncFromSyncIteratorContinuation(result, promiseCapability, syncIteratorRecord, true); // step 8
	},
	'return': function () {
		if (!$Promise) {
			throw new $SyntaxError('This environment does not support Promises.');
		}

		var O = this; // step 1

		SLOT.assert(O, '[[SyncIteratorRecord]]'); // step 2

		var valueIsPresent = arguments.length > 0;
		var value = valueIsPresent ? arguments[0] : void undefined;

		var promiseCapability = newPromiseCapability(); // step 3
		var syncIteratorRecord = SLOT.get(O, '[[SyncIteratorRecord]]'); // step 4
		var syncIterator = syncIteratorRecord['[[Iterator]]']; // step 5
		var result;
		try {
			var iteratorReturn = GetMethod(syncIterator, 'return'); // step 6

			if (typeof iteratorReturn === 'undefined') { // step 8
				var iteratorResult = CreateIteratorResultObject(value, true); // step 8.a
				Call(promiseCapability['[[Resolve]]'], void undefined, [iteratorResult]); // step 8.b
				return promiseCapability['[[Promise]]']; // step 8.c
			}
			if (valueIsPresent) { // step 9
				result = Call(iteratorReturn, syncIterator, [value]); // step 9.a
			} else { // step 10
				result = Call(iteratorReturn, syncIterator); // step 10.a
			}
		} catch (e) {
			Call(promiseCapability['[[Reject]]'], void undefined, [e]); // steps 7, 11
			return promiseCapability['[[Promise]]'];
		}
		if (!isObject(result)) { // step 12
			Call(promiseCapability['[[Reject]]'], void undefined, [new $TypeError('Iterator `return` method returned a non-object value.')]); // step 12.a
			return promiseCapability['[[Promise]]']; // step 12.b
		}

		return AsyncFromSyncIteratorContinuation(result, promiseCapability, syncIteratorRecord, false); // step 13
	},
	'throw': function () {
		if (!$Promise) {
			throw new $SyntaxError('This environment does not support Promises.');
		}

		var O = this; // step 1

		SLOT.assert(O, '[[SyncIteratorRecord]]'); // step 2

		var valueIsPresent = arguments.length > 0;
		var value = valueIsPresent ? arguments[0] : void undefined;

		var promiseCapability = newPromiseCapability(); // step 3
		var syncIteratorRecord = SLOT.get(O, '[[SyncIteratorRecord]]'); // step 4
		var syncIterator = syncIteratorRecord['[[Iterator]]']; // step 5
		var result;
		try {
			var throwMethod = GetMethod(syncIterator, 'throw'); // step 6

			if (typeof throwMethod === 'undefined') { // step 8
				IteratorClose(syncIteratorRecord, NormalCompletion()); // steps 8.b-8.d
				Call(promiseCapability['[[Reject]]'], void undefined, [new $TypeError('Iterator does not have a `throw` method.')]); // step 8.g
				return promiseCapability['[[Promise]]']; // step 8.h
			}
			if (valueIsPresent) { // step 9
				result = Call(throwMethod, syncIterator, [value]); // step 9.a
			} else { // step 10
				result = Call(throwMethod, syncIterator); // step 10.a
			}
		} catch (e) {
			Call(promiseCapability['[[Reject]]'], void undefined, [e]); // steps 7, 8.d, 11
			return promiseCapability['[[Promise]]'];
		}
		if (!isObject(result)) { // step 12
			Call(promiseCapability['[[Reject]]'], void undefined, [new $TypeError('Iterator `throw` method returned a non-object value.')]); // step 12.a
			return promiseCapability['[[Promise]]']; // step 12.b
		}

		return AsyncFromSyncIteratorContinuation(result, promiseCapability, syncIteratorRecord, true); // step 13
	}
};

// https://262.ecma-international.org/16.0/#sec-createasyncfromsynciterator

module.exports = function CreateAsyncFromSyncIterator(syncIteratorRecord) {
	if (!isIteratorRecord(syncIteratorRecord)) {
		throw new $TypeError('Assertion failed: `syncIteratorRecord` must be an Iterator Record');
	}

	// var asyncIterator = OrdinaryObjectCreate(%AsyncFromSyncIteratorPrototype%, « [[SyncIteratorRecord]] »); // step 1
	var asyncIterator = OrdinaryObjectCreate($AsyncFromSyncIteratorPrototype);

	SLOT.set(asyncIterator, '[[SyncIteratorRecord]]', syncIteratorRecord); // step 2

	var nextMethod = Get(asyncIterator, 'next'); // step 3

	return { // steps 3-4
		'[[Iterator]]': asyncIterator,
		'[[NextMethod]]': nextMethod,
		'[[Done]]': false
	};
};

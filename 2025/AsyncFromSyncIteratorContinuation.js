'use strict';

var GetIntrinsic = require('get-intrinsic');

var $SyntaxError = require('es-errors/syntax');
var $TypeError = require('es-errors/type');
var isObject = require('es-object-atoms/isObject');
var $Promise = GetIntrinsic('%Promise%', true);

var callBound = require('call-bound');

var Call = require('./Call');
var CreateIteratorResultObject = require('./CreateIteratorResultObject');
var IteratorClose = require('./IteratorClose');
var IteratorComplete = require('./IteratorComplete');
var IteratorValue = require('./IteratorValue');
var PromiseResolve = require('./PromiseResolve');
var ThrowCompletion = require('./ThrowCompletion');

var isIteratorRecord = require('../helpers/records/iterator-record');
var isPromiseCapabilityRecord = require('../helpers/records/promise-capability-record');

var $then = callBound('Promise.prototype.then', true);

// https://262.ecma-international.org/16.0/#sec-asyncfromsynciteratorcontinuation

module.exports = function AsyncFromSyncIteratorContinuation(
	result,
	promiseCapability,
	syncIteratorRecord,
	closeOnRejection
) {
	if (!isObject(result)) {
		throw new $TypeError('Assertion failed: Type(O) is not Object');
	}
	if (!isPromiseCapabilityRecord(promiseCapability)) {
		throw new $TypeError('Assertion failed: `promiseCapability` must be a PromiseCapability Record');
	}
	if (!isIteratorRecord(syncIteratorRecord)) {
		throw new $TypeError('Assertion failed: `syncIteratorRecord` must be an Iterator Record');
	}
	if (typeof closeOnRejection !== 'boolean') {
		throw new $TypeError('Assertion failed: `closeOnRejection` must be a Boolean');
	}

	if (!$Promise) {
		throw new $SyntaxError('This environment does not support Promises.');
	}

	var reject = function (error) {
		Call(promiseCapability['[[Reject]]'], void undefined, [error]);
	};

	var done;
	var value;
	try {
		done = IteratorComplete(result); // steps 2-3
		value = IteratorValue(result); // steps 4-5
	} catch (e) {
		reject(e); // steps 3, 5
		return promiseCapability['[[Promise]]'];
	}

	var closeIterator = function (error) {
		try {
			IteratorClose(syncIteratorRecord, ThrowCompletion(error)); // step 13.a.i
		} catch (e) {
			reject(e);
		}
	};

	var valueWrapper;
	try {
		valueWrapper = PromiseResolve($Promise, value); // step 6
	} catch (e) {
		if (!done && closeOnRejection) { // step 7
			closeIterator(e); // steps 7.a, 8
		} else {
			reject(e); // step 8
		}
		return promiseCapability['[[Promise]]'];
	}

	var onFulfilled = function (v) { // steps 9-10
		Call(promiseCapability['[[Resolve]]'], void undefined, [CreateIteratorResultObject(v, done)]); // step 9.a
	};

	var onRejected = done || !closeOnRejection ? reject : closeIterator; // steps 12-13

	$then(valueWrapper, onFulfilled, onRejected); // step 14

	return promiseCapability['[[Promise]]']; // step 15
};
